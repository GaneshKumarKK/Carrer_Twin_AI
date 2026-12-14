from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Student
from ..schemas import AuthResponse, LoginRequest, RegisterRequest
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=422, detail="Passwords do not match")
    existing = db.scalar(select(Student).where(Student.email == str(payload.email).lower()))
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    student = Student(
        full_name=payload.full_name.strip(), email=str(payload.email).lower(), password_hash=hash_password(payload.password),
        college=payload.college.strip(), degree=payload.degree.strip(), department=payload.department.strip(),
        current_year=payload.current_year, skills=[], interests=[], target_career="",
    )
    db.add(student)
    db.commit()
    db.refresh(student)
    return {"token": create_access_token(student.id), "user": student}


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    student = db.scalar(select(Student).where(Student.email == str(payload.email).lower()))
    if not student or not verify_password(payload.password, student.password_hash):
        raise HTTPException(status_code=401, detail="Email or password is incorrect")
    return {"token": create_access_token(student.id), "user": student}
