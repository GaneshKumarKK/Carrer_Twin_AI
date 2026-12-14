export type StudentProfile = {
  id: number;
  name: string;
  fullName: string;
  email: string;
  college: string;
  degree: string;
  department: string;
  currentYear: number;
  skills: string[];
  interests: string[];
  targetCareer: string;
  createdAt: string | Date;
  updatedAt: string | Date;
};

export type StudentProfileForm = {
  fullName: string;
  email: string;
  college: string;
  degree: string;
  department: string;
  currentYear: string;
  skills: string;
  interests: string;
  targetCareer: string;
};
