from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException


class ErrorResponse(BaseModel):
    """Format respons error seragam dalam Bahasa Indonesia."""

    kode: str
    pesan: str


class AppError(Exception):
    """Exception aplikasi dengan kode error terstruktur."""

    def __init__(
        self, kode: str, pesan: str, status_code: int = status.HTTP_400_BAD_REQUEST
    ) -> None:
        self.kode = kode
        self.pesan = pesan
        self.status_code = status_code
        super().__init__(pesan)


def register_exception_handlers(app: FastAPI) -> None:
    """Daftarkan handler exception global agar respons selalu {kode, pesan}."""

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"kode": exc.kode, "pesan": exc.pesan},
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        kode_map = {
            401: "TIDAK_TERAUTENTIKASI",
            403: "AKSES_DITOLAK",
            404: "DATA_TIDAK_DITEMUKAN",
            405: "METODE_TIDAK_DIIZINKAN",
            429: "TERLALU_BANYAK_PERMINTAAN",
        }
        kode = kode_map.get(exc.status_code, f"HTTP_{exc.status_code}")
        pesan = (
            "Sumber daya yang diminta tidak ditemukan."
            if exc.status_code == 404 and exc.detail == "Not Found"
            else (str(exc.detail) if exc.detail else "Terjadi kesalahan pada permintaan.")
        )
        return JSONResponse(status_code=exc.status_code, content={"kode": kode, "pesan": pesan})

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        first_err = exc.errors()[0] if exc.errors() else {}
        lokasi = ".".join(str(x) for x in first_err.get("loc", []) if x != "body")
        pesan = (
            f"Data masukan tidak valid pada kolom '{lokasi}'."
            if lokasi
            else "Data masukan tidak valid."
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={"kode": "VALIDASI_GAGAL", "pesan": pesan},
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, _exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "kode": "KESALAHAN_INTERNAL",
                "pesan": "Terjadi kesalahan internal pada server. Silakan coba beberapa saat lagi.",
            },
        )
