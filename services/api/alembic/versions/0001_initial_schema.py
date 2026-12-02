"""Skema awal Krakatau Sentinel (posko, telemetri, prediksi, pengguna, audit).

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-01 09:24:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from geoalchemy2 import Geometry

from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    is_postgres = bind.dialect.name == "postgresql"
    geom_col_type = (
        Geometry(geometry_type="POINT", srid=4326) if is_postgres else sa.String(length=120)
    )

    op.create_table(
        "posko",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("nama_posko", sa.String(length=150), nullable=False),
        sa.Column("wilayah", sa.String(length=100), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("geom", geom_col_type, nullable=False),
        sa.Column("kapasitas_total", sa.Integer(), nullable=False),
        sa.Column("jumlah_pengungsi", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "sisa_kapasitas",
            sa.Integer(),
            sa.Computed("kapasitas_total - jumlah_pengungsi", persisted=True),
            nullable=False,
        ),
        sa.Column("status_logistik", sa.String(length=20), nullable=False, server_default="Aman"),
        sa.Column("fasilitas_medis", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("kontak_pic", sa.String(length=50), nullable=False),
        sa.Column("catatan", sa.Text(), nullable=True),
        sa.Column("diperbarui_pada", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.CheckConstraint("kapasitas_total > 0", name="ck_posko_kapasitas_positif"),
        sa.CheckConstraint("jumlah_pengungsi >= 0", name="ck_posko_pengungsi_nonnegatif"),
        sa.CheckConstraint(
            "jumlah_pengungsi <= kapasitas_total", name="ck_posko_pengungsi_maks_kapasitas"
        ),
        sa.CheckConstraint(
            "status_logistik IN ('Aman', 'Menipis', 'Kritis')", name="ck_posko_status_logistik"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    if is_postgres:
        op.create_index("ix_posko_geom", "posko", ["geom"], postgresql_using="gist")

    op.create_table(
        "telemetri_atmosfer",
        sa.Column("waktu", sa.DateTime(timezone=True), nullable=False),
        sa.Column("aqi_us", sa.Float(), nullable=False),
        sa.Column("pm25", sa.Float(), nullable=False),
        sa.Column("pm10", sa.Float(), nullable=False),
        sa.Column("so2", sa.Float(), nullable=False),
        sa.Column("co", sa.Float(), nullable=False),
        sa.Column("wind_speed", sa.Float(), nullable=False),
        sa.Column("temp_c", sa.Float(), nullable=False),
        sa.Column("humidity_pct", sa.Float(), nullable=False),
        sa.Column("sumber", sa.String(length=100), nullable=False),
        sa.Column("diinterpolasi", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.PrimaryKeyConstraint("waktu"),
    )

    op.create_table(
        "prediksi_aqi",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("waktu_dasar", sa.DateTime(timezone=True), nullable=False),
        sa.Column("h1", sa.Float(), nullable=False),
        sa.Column("h2", sa.Float(), nullable=False),
        sa.Column("h3", sa.Float(), nullable=False),
        sa.Column("versi_model", sa.String(length=50), nullable=False),
        sa.Column("dibuat_pada", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_prediksi_aqi_waktu_dasar", "prediksi_aqi", ["waktu_dasar"])

    op.create_table(
        "pengguna",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("peran", sa.String(length=20), nullable=False),
        sa.Column("posko_id", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["posko_id"], ["posko.id"], ondelete="SET NULL"),
        sa.CheckConstraint("peran IN ('bpbd', 'pic')", name="ck_pengguna_peran"),
        sa.CheckConstraint(
            "(peran != 'pic') OR (posko_id IS NOT NULL)",
            name="ck_pengguna_pic_wajib_posko",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_pengguna_email", "pengguna", ["email"], unique=True)

    op.create_table(
        "audit_posko",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("posko_id", sa.Integer(), nullable=False),
        sa.Column("pengguna_id", sa.Integer(), nullable=False),
        sa.Column("waktu", sa.DateTime(timezone=True), nullable=False),
        sa.Column("nilai_lama", sa.JSON(), nullable=False),
        sa.Column("nilai_baru", sa.JSON(), nullable=False),
        sa.ForeignKeyConstraint(["pengguna_id"], ["pengguna.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["posko_id"], ["posko.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_audit_posko_posko_id", "audit_posko", ["posko_id"])


def downgrade() -> None:
    op.drop_index("ix_audit_posko_posko_id", table_name="audit_posko")
    op.drop_table("audit_posko")
    op.drop_index("ix_pengguna_email", table_name="pengguna")
    op.drop_table("pengguna")
    op.drop_index("ix_prediksi_aqi_waktu_dasar", table_name="prediksi_aqi")
    op.drop_table("prediksi_aqi")
    op.drop_table("telemetri_atmosfer")
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.drop_index("ix_posko_geom", table_name="posko")
    op.drop_table("posko")
