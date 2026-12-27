"""Windows distribution: one loopback server, one local profile, no dev configuration."""

import argparse
import os
from pathlib import Path
import socket
import sys
import tempfile
import webbrowser

from alembic import command
from alembic.config import Config
from fastapi import FastAPI, Request
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
import uvicorn


def configure_profile(trial: bool, origin: str) -> Path:
    home = Path(os.environ["LOCALAPPDATA"]) / "Task Garden"
    if trial:
        trials = home / "trials"
        trials.mkdir(parents=True, exist_ok=True)
        home = Path(tempfile.mkdtemp(prefix="garden-", dir=trials))
    (home / "data" / "sqlite").mkdir(parents=True, exist_ok=True)
    # Never inherit the developer's database, hosted config or API credentials.
    for key in list(os.environ):
        if key.upper().startswith("TASK_GARDEN_"):
            del os.environ[key]
    os.environ.update(
        TASK_GARDEN_CORS_ALLOWED_ORIGINS=origin,
        TASK_GARDEN_API_PORT=origin.rsplit(":", 1)[1],
        TASK_GARDEN_ENV="desktop",
        NO_PROXY="localhost,127.0.0.1,::1",
    )
    os.chdir(home)
    return home


def application(bundle: Path, origin: str) -> FastAPI:
    # Import only after selecting the profile: settings and DB connections are cached.
    from app.main import app as api

    migration = Config()
    migration.set_main_option("script_location", str(bundle / "migrations").replace("%", "%%"))
    command.upgrade(migration, "head")
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1"])

    @app.middleware("http")
    async def same_origin(request: Request, call_next):
        foreign_origin = request.headers.get("origin", origin) != origin
        cross_site_write = request.headers.get("sec-fetch-site") == "cross-site" and request.method != "GET"
        if foreign_origin or cross_site_write:
            return PlainTextResponse("Open Task Garden in its own window.", status_code=403)
        response = await call_next(request)
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Cache-Control"] = "no-store"
        return response

    app.mount("/api", api)
    app.mount("/", StaticFiles(directory=bundle / "web", html=True))
    return app


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--try-new", action="store_true")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    sys.dont_write_bytecode = True
    port = 8766 if args.try_new else 8765
    origin = f"http://127.0.0.1:{port}"
    bundle = Path(__file__).resolve().parent
    with socket.socket() as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        try:
            listener.bind(("127.0.0.1", port))
        except OSError as exc:
            raise RuntimeError(f"Port {port} is busy. Is Task Garden already open?") from exc
        profile = configure_profile(args.try_new, origin)
        app = application(bundle, origin)
        if args.try_new:
            print("New user trial. Each launch creates a separate garden.")
        print(f"Task Garden: {origin}/\nData: {profile}\nKeep this window open. Press Ctrl+C to quit.", flush=True)
        listener.listen()
        if not args.no_browser:
            webbrowser.open(origin + "/")
        config = uvicorn.Config(app, loop="asyncio", http="h11", ws="none", access_log=False,
                                proxy_headers=False, log_level="warning")
        uvicorn.Server(config).run(sockets=[listener])


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Task Garden could not start: {exc}", file=sys.stderr)
        if sys.stdin.isatty() and "--no-browser" not in sys.argv:
            input("Press Enter to close.")
        raise SystemExit(1)
