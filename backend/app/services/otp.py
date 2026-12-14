import hashlib
import hmac
import secrets

from ..config import settings


def generate_otp() -> str:
    return f"{secrets.randbelow(10000):04d}"


def hash_otp(otp: str) -> str:
    return hmac.new(
        settings.jwt_secret.encode(), str(otp).encode(), hashlib.sha256
    ).hexdigest()


def verify_otp(otp: str, otp_hash: str) -> bool:
    return hmac.compare_digest(hash_otp(otp), otp_hash)
