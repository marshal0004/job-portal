"""Two-Factor Authentication (TOTP) service."""

import base64
import hashlib
import json
import secrets
import io
from typing import List, Optional, Tuple

import pyotp
import qrcode

from app.core.config import settings


class TwoFactorService:
    """Handles TOTP-based two-factor authentication setup and verification."""

    # ------------------------------------------------------------------ #
    #  Secret & QR Code Generation
    # ------------------------------------------------------------------ #

    @staticmethod
    def generate_secret() -> str:
        """Generate a base32-encoded TOTP secret.

        Returns:
            A base32 string suitable for use with pyotp / authenticator apps.
        """
        return pyotp.random_base32(length=settings.TOTP_SECRET_LENGTH)

    @staticmethod
    def generate_qr_code_url(secret: str, email: str) -> str:
        """Generate an otpauth:// URI for the TOTP secret.

        Args:
            secret: Base32-encoded TOTP secret.
            email: User email to display in the authenticator app.

        Returns:
            otpauth:// URI string.
        """
        totp = pyotp.TOTP(secret)
        return totp.provisioning_uri(name=email, issuer_name=settings.TOTP_ISSUER)

    @staticmethod
    def generate_qr_code_image(uri: str) -> str:
        """Generate a QR code image as a base64-encoded data URI.

        Attempts to produce a PNG using Pillow.  If Pillow is not available
        (e.g. in minimal deployments), falls back to an SVG data-URI which
        requires no native dependencies.

        Args:
            uri: The otpauth:// URI to encode.

        Returns:
            A base64 data-URI string (data:image/png;base64,... or
            data:image/svg+xml;base64,...).
        """
        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_M,
            box_size=10,
            border=4,
        )
        qr.add_data(uri)
        qr.make(fit=True)

        try:
            # Try Pillow-based PNG generation
            from qrcode.image.pil import PilImage
            img = qr.make_image(fill_color="black", back_color="white", image_factory=PilImage)
            buffer = io.BytesIO()
            img.save(buffer, format="PNG")
            buffer.seek(0)
            img_base64 = base64.b64encode(buffer.getvalue()).decode("utf-8")
            return f"data:image/png;base64,{img_base64}"
        except ImportError:
            # Fallback: SVG (pure Python, no native deps)
            from qrcode.image.svg import SvgImage
            img = qr.make_image(image_factory=SvgImage)
            svg_data = img.to_string()
            if isinstance(svg_data, str):
                svg_bytes = svg_data.encode("utf-8")
            else:
                svg_bytes = svg_data
            svg_base64 = base64.b64encode(svg_bytes).decode("utf-8")
            return f"data:image/svg+xml;base64,{svg_base64}"

    # ------------------------------------------------------------------ #
    #  TOTP Verification
    # ------------------------------------------------------------------ #

    @staticmethod
    def verify_totp(secret: str, code: str) -> bool:
        """Verify a TOTP code against the secret.

        Uses a window of 1, allowing 30 seconds of clock drift in each
        direction (previous and next codes are also accepted).

        Args:
            secret: Base32-encoded TOTP secret.
            code: 6-digit TOTP code to verify.

        Returns:
            True if the code is valid within the window, False otherwise.
        """
        totp = pyotp.TOTP(secret)
        return totp.verify(code, valid_window=1)

    # ------------------------------------------------------------------ #
    #  Backup Codes
    # ------------------------------------------------------------------ #

    @staticmethod
    def generate_backup_codes(count: int = 10) -> List[str]:
        """Generate single-use backup codes.

        Each code is an 8-character alphanumeric string.

        Args:
            count: Number of backup codes to generate (default 10).

        Returns:
            List of plain-text backup code strings.
        """
        codes = []
        for _ in range(count):
            code = secrets.token_hex(4).upper()  # 8 hex chars
            codes.append(code)
        return codes

    @staticmethod
    def hash_backup_codes(codes: List[str]) -> List[str]:
        """Hash backup codes for secure storage.

        Uses SHA-256 for one-way hashing so that plaintext codes are never
        stored in the database.

        Args:
            codes: List of plain-text backup codes.

        Returns:
            List of hex-encoded SHA-256 hashes.
        """
        return [
            hashlib.sha256(code.encode("utf-8")).hexdigest()
            for code in codes
        ]

    @staticmethod
    def verify_backup_code(hashed_codes_json: str, code: str) -> Tuple[bool, str]:
        """Verify a backup code and consume it if valid.

        Args:
            hashed_codes_json: JSON string of stored hashed backup codes.
            code: Plain-text backup code to verify.

        Returns:
            Tuple of (is_valid, updated_hashed_codes_json).
            If valid, the used code is removed from the list.
            If invalid, the list is returned unchanged.
        """
        try:
            hashed_codes = json.loads(hashed_codes_json)
        except (json.JSONDecodeError, TypeError):
            return False, hashed_codes_json

        code_hash = hashlib.sha256(code.encode("utf-8")).hexdigest()

        if code_hash in hashed_codes:
            # Remove the used code
            hashed_codes.remove(code_hash)
            return True, json.dumps(hashed_codes)

        return False, hashed_codes_json
