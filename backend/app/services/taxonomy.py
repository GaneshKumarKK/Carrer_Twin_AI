from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class SkillDefinition:
    name: str
    aliases: tuple[str, ...]
    category: str


SKILL_TAXONOMY: tuple[SkillDefinition, ...] = (
    SkillDefinition("Python", ("python", "python programming", "python3", "py"), "Programming Languages"),
    SkillDefinition("SQL", ("sql", "structured query language", "relational database"), "Programming Languages"),
    SkillDefinition("JavaScript", ("javascript", "js", "ecmascript"), "Programming Languages"),
    SkillDefinition("TypeScript", ("typescript", "ts"), "Programming Languages"),
    SkillDefinition("Java", ("java", "core java"), "Programming Languages"),
    SkillDefinition("C++", ("c++", "cpp"), "Programming Languages"),
    SkillDefinition("Go", ("go", "golang"), "Programming Languages"),
    SkillDefinition("React", ("react", "react.js", "reactjs"), "Frameworks"),
    SkillDefinition("FastAPI", ("fastapi",), "Frameworks"),
    SkillDefinition("Django", ("django",), "Frameworks"),
    SkillDefinition("Spring Boot", ("spring boot", "spring"), "Frameworks"),
    SkillDefinition("PostgreSQL", ("postgresql", "postgres"), "Databases"),
    SkillDefinition("MySQL", ("mysql",), "Databases"),
    SkillDefinition("MongoDB", ("mongodb", "mongo"), "Databases"),
    SkillDefinition("Redis", ("redis",), "Databases"),
    SkillDefinition("Docker", ("docker", "docker containers", "containerization"), "Tools"),
    SkillDefinition("Kubernetes", ("kubernetes", "k8s"), "Tools"),
    SkillDefinition("Git", ("git", "version control"), "Tools"),
    SkillDefinition("CI/CD", ("ci/cd", "continuous integration", "cicd"), "Tools"),
    SkillDefinition("Linux", ("linux", "unix", "linux administration"), "Tools"),
    SkillDefinition("Terraform", ("terraform", "iac", "infrastructure as code"), "Tools"),
    SkillDefinition("AWS", ("aws", "amazon web services"), "Cloud"),
    SkillDefinition("Microsoft Azure", ("microsoft azure", "azure"), "Cloud"),
    SkillDefinition("Google Cloud", ("google cloud", "gcp", "google cloud platform"), "Cloud"),
    SkillDefinition("Machine Learning", ("machine learning", "ml"), "AI/ML"),
    SkillDefinition("Deep Learning", ("deep learning", "dl"), "AI/ML"),
    SkillDefinition("Supervised Learning", ("supervised learning",), "AI/ML"),
    SkillDefinition("Model Evaluation", ("model evaluation", "model validation", "ml evaluation"), "AI/ML"),
    SkillDefinition("Large Language Models", ("large language models", "llm", "llms"), "AI/ML"),
    SkillDefinition("Transformers", ("transformers", "transformer models", "hugging face"), "AI/ML"),
    SkillDefinition("Embeddings", ("embeddings", "vector embeddings", "text embeddings"), "AI/ML"),
    SkillDefinition("Retrieval-Augmented Generation", ("retrieval-augmented generation", "rag", "retrieval augmented generation"), "AI/ML"),
    SkillDefinition("Pandas", ("pandas",), "Tools"),
    SkillDefinition("NumPy", ("numpy",), "Tools"),
    SkillDefinition("PyTorch", ("pytorch",), "AI/ML"),
    SkillDefinition("TensorFlow", ("tensorflow", "tf"), "AI/ML"),
    SkillDefinition("scikit-learn", ("scikit-learn", "sklearn"), "AI/ML"),
)
