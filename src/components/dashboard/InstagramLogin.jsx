import React, { useState } from "react";
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from '../../lib/firebase';
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Separator } from "../ui/separator";
import { Facebook } from "lucide-react";

// The component now receives campaignId, onSuccess, and onBack as props
const InstagramLogin = ({ campaignId, onSuccess, onBack }) => {
    const [user, authLoading] = useAuthState(auth);

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!user) {
            setError("You must be logged into AutoDM Pro to connect an Instagram account.");
            return;
        }
        setLoading(true);
        setMessage(null);
        setError(null);
    
        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/instagram/connect`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: user.uid,
                    campaign_id: campaignId,
                    username: username,
                    password: password,
                }),
            });
    
            // First, check for network-level errors (like 500 server crash)
            if (!res.ok) {
                throw new Error("A server error occurred. Please try again later.");
            }
    
            const data = await res.json();
    
            // --- THIS IS THE KEY FIX ---
            // Now, check for the application-level status from the JSON
            if (data.status === "success") {
                setMessage("Success! Redirecting back to your dashboard...");
                setTimeout(() => onSuccess(), 2000);
            } else {
                // If status is 'error', throw an error with the message from the backend
                throw new Error(data.message || "An unknown error occurred.");
            }
    
        } catch (err) {
            // This will now correctly display backend messages like "Incorrect username or password."
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };
    if (authLoading) {
        return <div className="min-h-screen bg-black flex items-center justify-center text-white">Loading...</div>;
    }
    // --- End of preserved logic ---


    // Footer links for easy mapping
    const footerLinks1 = ["Meta", "About", "Blog", "Jobs", "Help", "API", "Privacy", "Terms", "Locations", "Instagram Lite", "Threads", "Contact Uploading & Non-Users", "Meta Verified"];
    const footerLinks2 = ["English", "© 2025 Instagram from Meta"];

    return (
        <div className="min-h-screen bg-black text-zinc-300 flex flex-col">

            <main className="flex flex-grow items-center justify-center w-full px-4">
                {/* The outer flex container and the image showcase div have been removed */}

                {/* The Login Form is now the direct child and will be centered */}
                <div className="w-full max-w-[350px] flex flex-col space-y-3">
                    <div className="bg-black border border-zinc-800 rounded-lg p-10 flex flex-col items-center">
                        {/* Instagram Logo */}
                        <img
                            src="https://upload.wikimedia.org/wikipedia/commons/thumb/2/2a/Instagram_logo.svg/1280px-Instagram_logo.svg.png"
                            alt="Instagram"
                            className="h-[51px] w-[175px] mb-10 invert"
                        />

                        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-2">
                            <Input
                                type="text"
                                placeholder="Phone number, username, or email"
                                className="bg-[#1A1A1A] border-zinc-700 h-10 text-xs text-white placeholder:text-zinc-500 focus:border-zinc-500"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                required
                            />
                            <Input
                                type="password"
                                placeholder="Password"
                                className="bg-[#1A1A1A] border-zinc-700 h-10 text-xs text-white placeholder:text-zinc-500 focus:border-zinc-500"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                            <Button type="submit" disabled={loading} className="w-full mt-3 h-8 font-semibold bg-[#0054E0] hover:bg-[#0047b8] text-white text-sm">
                                {loading ? "Logging in..." : "Log in"}
                            </Button>
                        </form>

                        <div className="flex items-center w-full my-4">
                            <Separator className="flex-1 bg-zinc-700" />
                            <span className="px-4 text-xs font-semibold text-zinc-400">OR</span>
                            <Separator className="flex-1 bg-zinc-700" />
                        </div>

                        <div className="text-center w-full flex flex-col items-center gap-4">
                            <button className="text-sm font-semibold text-[#385185] flex items-center justify-center w-full">
                                <span className="w-4 h-4 mr-2 bg-[url('https://static.cdninstagram.com/rsrc.php/v3/y5/r/TJztmXpCE-g.png')] bg-no-repeat bg-[0px_-25px]"></span>
                                Log in with Facebook
                            </button>

                            <a href="#" className="text-xs text-[#E0F1FF]">Forgot password?</a>
                        </div>
                    </div>

                    <div className="w-full bg-black border border-zinc-800 rounded-lg p-6 text-center">
                        <p className="text-sm text-zinc-300">
                            Don't have an account? <a href="#" className="text-[#0095F6] font-semibold">Sign up</a>
                        </p>
                    </div>

                    {/* Error/Success Messages are now placed logically after the form */}
                    {error && <p className="text-red-500 text-sm text-center mt-4">{error}</p>}
                    {message && <p className="text-green-500 text-sm text-center mt-4">{message}</p>}
                </div>
            </main>

            {/* Footer Section */}
            <footer className="text-center text-xs text-zinc-500 py-6 px-4">
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 mb-4">
                    {footerLinks1.map(link => <a href="#" key={link} className="hover:underline">{link}</a>)}
                </div>
                <div className="flex items-center justify-center gap-x-4">
                    {footerLinks2.map(link => <span key={link}>{link}</span>)}
                </div>
            </footer>
        </div>
    );
}

export default InstagramLogin;