# crypto.py

import os
import base64
import json
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives import hashes, hmac
from cryptography.hazmat.primitives import padding
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.exceptions import InvalidTag, InvalidSignature, AlreadyFinalized

# -----------------------------------------------------------------------------
# 🔒 SECURITY WARNING:
# NEVER hardcode your key here. Use an environment variable.
# Example: export CRYPTO_KEY=$(openssl rand -base64 32)
# -----------------------------------------------------------------------------

def _get_key_from_env():
    """
    Fetches the cryptographic key from an environment variable.
    This is the most secure way to manage secrets.
    """
    key = os.getenv("CRYPTO_KEY")
    if not key:
        raise ValueError("❌ Environment variable 'CRYPTO_KEY' not found. "
                         "Please set it with a secure 32-byte Base64 encoded key.")
    try:
        # The key should be a 32-byte key for AES-256
        return base64.urlsafe_b64decode(key)
    except Exception as e:
        raise ValueError(f"❌ Invalid 'CRYPTO_KEY' format. "
                         f"Please ensure it's a valid Base64 string. Error: {e}")

def encrypt_data(data_string: str) -> str:
    """
    Encrypts a string of data using AES-256 GCM and returns a Base64-encoded string.
    The output is a single blob containing the nonce, ciphertext, and tag.
    
    :param data_string: The plain-text data string to encrypt (e.g., the JSON cookie).
    :return: A Base64-encoded string of the encrypted data blob.
    """
    try:
        # Get the secret key from the environment
        key = _get_key_from_env()

        # Generate a secure random nonce (Initialization Vector)
        nonce = os.urandom(12)  # GCM recommends 96-bit (12-byte) nonce

        # Create the AES GCM cipher
        aes_cipher = Cipher(
            algorithms.AES(key),
            modes.GCM(nonce),
            backend=default_backend()
        )
        encryptor = aes_cipher.encryptor()

        # Encrypt the data
        ciphertext = encryptor.update(data_string.encode('utf-8')) + encryptor.finalize()

        # The GCM tag provides integrity and authenticity
        tag = encryptor.tag

        # Combine nonce, ciphertext, and tag into one blob and encode as Base64
        encrypted_blob = nonce + ciphertext + tag
        return base64.urlsafe_b64encode(encrypted_blob).decode('utf-8')

    except Exception as e:
        print(f"❌ Encryption failed: {e}")
        return None

def decrypt_data(encrypted_data_string: str) -> str:
    """
    Decrypts an AES-256 GCM encrypted data blob and returns the original string.
    
    :param encrypted_data_string: The Base64-encoded string of the encrypted data.
    :return: The decrypted plain-text string.
    """
    try:
        # Get the secret key from the environment
        key = _get_key_from_env()

        # Decode the Base64 string back to bytes
        encrypted_blob = base64.urlsafe_b64decode(encrypted_data_string)

        # Split the blob back into its components
        nonce = encrypted_blob[:12]
        ciphertext = encrypted_blob[12:-16]
        tag = encrypted_blob[-16:]

        # Create the AES GCM cipher
        aes_cipher = Cipher(
            algorithms.AES(key),
            modes.GCM(nonce, tag),
            backend=default_backend()
        )
        decryptor = aes_cipher.decryptor()

        # Decrypt and verify the tag
        decrypted_data = decryptor.update(ciphertext) + decryptor.finalize()
        
        return decrypted_data.decode('utf-8')

    except (InvalidTag, InvalidSignature, AlreadyFinalized) as e:
        # This means the data was tampered with or the wrong key was used.
        print(f"❌ Decryption failed: Data authenticity check failed. "
              f"The data may be corrupt or tampered with. Error: {e}")
        return None
    except Exception as e:
        print(f"❌ Decryption failed: {e}")
        return None