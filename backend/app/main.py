from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import Base, engine, settings
from .routers import auth, health, resume, students
from . import models  # noqa: F401 - registers SQLAlchemy models before create_all

Base.metadata.create_all(bind=engine)
app = FastAPI(title="CareerTwin AI API", version="1.0.0", description="CareerTwin AI Phase 1 student identity and profile API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(students.router)
app.include_router(resume.router)
