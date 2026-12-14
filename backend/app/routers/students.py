from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Student
from ..schemas import ProfileUpdate, StudentResponse
from ..security import bearer, subject_from_credentials

router = APIRouter(prefix="/api/students", tags=["students"])


def current_student(credentials: HTTPAuthorizationCredentials | None, db: Session) -> Student:
    student_id = subject_from_credentials(credentials)
    student = db.scalar(select(Student).where(Student.id == student_id))
    if not student:
        raise HTTPException(status_code=401, detail="Student account not found")
    return student


@router.get("/me", response_model=StudentResponse)
def get_me(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    return current_student(credentials, db)


@router.put("/me", response_model=StudentResponse)
def update_me(payload: ProfileUpdate, credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    student = current_student(credentials, db)
    email = str(payload.email).lower()
    existing = db.scalar(select(Student).where(Student.email == email, Student.id != student.id))
    if existing:
        raise HTTPException(status_code=409, detail="That email is already in use")
    for field in ("full_name", "email", "college", "degree", "department", "current_year", "skills", "interests", "target_career"):
        setattr(student, field, getattr(payload, field))
    student.email = email
    db.commit()
    db.refresh(student)
    return student
