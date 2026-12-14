export type ResumeRecord = { id: number; originalFilename: string; fileSize: number; processingStatus: "uploaded" | "processing" | "processed" | "failed"; processingError: string | null; uploadedAt: string; updatedAt: string };
export type StudentSkill = { id: number; studentId: number; skillName: string; skillCategory: string; source: "resume" | "student"; confidence: number | null; createdAt: string };
export type ResumeAnalysis = { skills?: string[]; skill_details?: { name: string; category: string }[]; programming_languages?: string[]; frameworks?: string[]; databases?: string[]; cloud?: string[]; tools?: string[]; ai_ml?: string[]; education?: string[]; certifications?: string[]; organizations?: string[]; roles?: string[]; projects?: string[]; entities?: { text: string; label: string }[]; model?: string };

async function request<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };

  if (init?.headers) {
    if (init.headers instanceof Headers) {
      init.headers.forEach((v, k) => {
        headers[k] = v;
      });
    } else if (Array.isArray(init.headers)) {
      init.headers.forEach(([k, v]) => {
        headers[k] = v;
      });
    } else {
      Object.assign(headers, init.headers);
    }
  }

  // When body is FormData, do not set Content-Type header so the browser generates the boundary automatically
  if (isFormData) {
    delete headers["Content-Type"];
    delete headers["content-type"];
  }

  const response = await fetch(path, { ...init, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? "Resume upload failed. Please try again.");
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const resumeApi = {
  getAnalysis: (token: string) => request<{ resume: ResumeRecord; analysis: ResumeAnalysis | null }>("/api/resume/analysis", token),
  getSkills: (token: string) => request<{ skills: StudentSkill[] }>("/api/students/me/skills", token),
  upload: (token: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return request<{ resume: ResumeRecord; analysis: ResumeAnalysis | null }>("/api/resume/upload", token, {
      method: "POST",
      body: formData,
    });
  },
  saveSkills: (token: string, skills: Array<Pick<StudentSkill, "skillName" | "skillCategory" | "source">>) => request<{ skills: StudentSkill[] }>("/api/students/me/skills", token, { method: "PUT", body: JSON.stringify({ skills }), headers: { "Content-Type": "application/json" } }),
  deleteResume: (token: string) => request<void>("/api/resume", token, { method: "DELETE" }),
};
