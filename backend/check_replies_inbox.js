// check_replies_inbox.js
// Keep detection logic unchanged; add Firestore updates like the old Playwright flow.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { IgApiClient } from "instagram-private-api";
import admin from "firebase-admin";

const require = createRequire(import.meta.url);

// __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Args from Python
// The decryptedSessionData is the new fourth argument
const [,, userId, campaignId, decryptedSessionData] = process.argv;
if (!userId || !campaignId) {
  console.log(JSON.stringify({ status: "error", message: "Missing userId or campaignId" }));
  process.exit(1);
}

// Firebase init
if (!admin.apps.length) {
  const serviceAccountPath = path.join(__dirname, "firebase_admin.json");
  const serviceAccount = require(serviceAccountPath);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}
const db = admin.firestore();

// Use stored serialized session_data from Firestore
async function loginWithSessionData(ig, sessionData) {
  try {
    await ig.state.deserialize(sessionData);
    await ig.account.currentUser(); // sanity check
  } catch {
    throw new Error("Invalid or expired Instagram session_data");
  }
}

async function checkReplies() {
  try {
    // 1) Fetch campaign
    const campRef = db.collection("users").doc(userId).collection("campaigns").doc(campaignId);
    const campSnap = await campRef.get();
    if (!campSnap.exists) {
      return { status: "error", message: "Campaign not found" };
    }
    const campData = campSnap.data() || {};
    if (campData.status === "paused") {
      return { status: "skipped", message: "Campaign paused" };
    }

    // Need session_data
    if (!decryptedSessionData) {
      return { status: "error", message: "No decrypted session_data provided" };
    }

    // 2) Leads with status 'done' (only check those)
    const leadsSnap = await campRef.collection("leads").where("status", "==", "done").get();
    if (leadsSnap.empty) {
      // still update last_checked_at for parity
      await campRef.update({ last_checked_at: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
      return { status: "success", replies: [], new_replies: 0 };
    }

    // Already present:
    const doneLeads = leadsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    // NEW: only check leads that haven't replied yet
    const eligibleLeads = doneLeads.filter(l => !l.replied);

    // Early exit if nothing to check; still stamp last_checked_at
    if (eligibleLeads.length === 0) {
      await campRef.update({ last_checked_at: admin.firestore.FieldValue.serverTimestamp() }).catch(() => {});
      return { status: "success", replies: [], new_replies: 0 };
    }

    // Build usernames set from eligible (non-replied) leads ONLY
    const usernamesToCheck = new Set(
      eligibleLeads
        .map(l => (l.username || "").toString().trim().toLowerCase())
        .filter(Boolean)
    );

    // 3) IG login using session_data
    const ig = new IgApiClient();
    // Corrected: use the passed decrypted session data
    const sessionData = JSON.parse(decryptedSessionData);
    await loginWithSessionData(ig, sessionData);

    const me = await ig.account.currentUser();
    const myPk = (me && me.pk) ? me.pk.toString() : "";

    // 4) Fetch inbox and apply your existing reply detection logic
    const inboxFeed = ig.feed.directInbox();
    const threads = await inboxFeed.items();

    const foundReplies = [];
    let newRepliesAdded = 0; // only increment if it was not replied before

    for (const thread of threads) {
      const items = thread?.items || [];
      const lastItem = items[0];
      if (!lastItem) continue;

      const senderId = (lastItem.user_id ?? "").toString();
      if (senderId === myPk) continue; // skip our own messages

      // conversation partner (first user that is not me)
      const otherUser = (thread?.users?.[0]?.username || "").toLowerCase().trim();
      if (!otherUser || !usernamesToCheck.has(otherUser)) continue;

      const msgText = lastItem.text || "[Non-text message]";
      foundReplies.push({ username: otherUser });

      // 5) DB updates per lead (replicating old Playwright behavior safely)
      const leadObj = eligibleLeads.find(l => (l.username || "").toLowerCase() === otherUser);
      if (!leadObj) continue;

      const leadRef = campRef.collection("leads").doc(leadObj.id);

      // read fresh lead to avoid race & ensure we don't double count
      const leadSnap = await leadRef.get();
      const leadData = leadSnap.exists ? (leadSnap.data() || {}) : {};

      const alreadyReplied = Boolean(leadData.replied);

      // Update lead doc: only flags + timestamp (no `reply` / `reply_message`)
      const leadUpdate = {
        replied: true,
        replied_at: admin.firestore.FieldValue.serverTimestamp(),
      };

      await leadRef.update(leadUpdate).catch(async (e) => {
        // Create if missing for safety (should not happen because we queried it)
        if (e && e.code === 5 /* not-found */) {
          await leadRef.set(leadUpdate, { merge: true });
        } else {
          throw e;
        }
      });

      // Only increment campaign counters if this is a new reply for this lead
      if (!alreadyReplied) {
        newRepliesAdded += 1;
      }
    }

    // 6) Campaign stats update (total_replies, response_rate, success_rate)
    if (newRepliesAdded > 0) {
      const freshCampSnap = await campRef.get();
      const freshCamp = freshCampSnap.exists ? (freshCampSnap.data() || {}) : {};
      const prevTotalReplies = Number(freshCamp.total_replies || 0);
      const totalSent = Number(freshCamp.total_sent || 0);

      const newTotalReplies = prevTotalReplies + newRepliesAdded;
      const responseRate = totalSent > 0 ? (newTotalReplies / totalSent) * 100 : 0;

      await campRef.update({
        total_replies: newTotalReplies,
        response_rate: responseRate,
        success_rate: responseRate, // same as response_rate per your spec
        last_checked_at: admin.firestore.FieldValue.serverTimestamp(),
      });
    } else {
      // still stamp last_checked_at
      await campRef.update({
        last_checked_at: admin.firestore.FieldValue.serverTimestamp(),
      }).catch(() => {});
    }

    // 7) User-level success_rate (sum across all campaigns)
    try {
      const allCampsSnap = await db.collection("users").doc(userId).collection("campaigns").get();
      let sentSum = 0;
      let repliesSum = 0;
      allCampsSnap.forEach(d => {
        const c = d.data() || {};
        sentSum += Number(c.total_sent || 0);
        repliesSum += Number(c.total_replies || 0);
      });
      const userSuccessRate = sentSum > 0 ? (repliesSum / sentSum) * 100 : 0;
      await db.collection("users").doc(userId).update({
        success_rate: userSuccessRate,
      });
    } catch {
      // don't fail the whole task if user aggregate update fails
    }

    return {
      status: "success",
      replies: foundReplies,
      new_replies: newRepliesAdded,
    };

  } catch (err) {
    return { status: "error", message: err?.message || String(err) };
  }
}

checkReplies().then(result => {
  // IMPORTANT: Python expects ONLY one JSON line
  console.log(JSON.stringify(result));
});