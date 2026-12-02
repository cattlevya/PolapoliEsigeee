"""Skrip CLI pembuatan akun pengguna (bpbd atau pic) tanpa kredensial hardcode."""

from __future__ import annotations

import argparse
import getpass
import sys
from pathlib import Path

from argon2 import PasswordHasher
from sqlalchemy import select

API_DIR = Path(__file__).resolve().parents[1]
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from app.core.database import SessionLocal  # noqa: E402
from app.models.entities import Pengguna, Posko  # noqa: E402

_PH = PasswordHasher()


def create_user(email: str, peran: str, posko_id: int | None, password: str) -> Pengguna:
    """Buat pengguna baru di database dengan password hash Argon2."""
    if peran not in ("bpbd", "pic"):
        raise ValueError("Peran harus 'bpbd' atau 'pic'.")
    if peran == "pic" and posko_id is None:
        raise ValueError("Pengguna dengan peran 'pic' wajib menyertakan --posko-id.")
    if len(password) < 8:
        raise ValueError("Kata sandi minimal 8 karakter.")

    with SessionLocal() as db:
        existing = db.scalar(select(Pengguna).where(Pengguna.email == email.lower().strip()))
        if existing is not None:
            raise ValueError(f"Email '{email}' sudah terdaftar.")

        if posko_id is not None:
            posko = db.get(Posko, posko_id)
            if posko is None:
                raise ValueError(f"Posko dengan ID {posko_id} tidak ditemukan.")

        user = Pengguna(
            email=email.lower().strip(),
            password_hash=_PH.hash(password),
            peran=peran,
            posko_id=posko_id,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user


def main() -> None:
    parser = argparse.ArgumentParser(description="Buat pengguna Krakatau Sentinel (BPBD / PIC)")
    parser.add_argument("--email", required=True, help="Email pengguna")
    parser.add_argument("--peran", required=True, choices=["bpbd", "pic"], help="Peran pengguna")
    parser.add_argument("--posko-id", type=int, default=None, help="ID posko (wajib untuk PIC)")
    args = parser.parse_args()

    pwd = getpass.getpass("Masukkan kata sandi (min. 8 karakter): ")
    pwd_confirm = getpass.getpass("Ulangi kata sandi: ")
    if pwd != pwd_confirm:
        print("Galat: konfirmasi kata sandi tidak cocok.", file=sys.stderr)
        sys.exit(1)

    try:
        user = create_user(args.email, args.peran, args.posko_id, pwd)
    except ValueError as exc:
        print(f"Galat: {exc}", file=sys.stderr)
        sys.exit(1)

    print(f"Pengguna berhasil dibuat: id={user.id}, email={user.email}, peran={user.peran}")


if __name__ == "__main__":
    main()
