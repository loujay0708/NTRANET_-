export type AllowedStudent = {
  name: string;
  cohort: string;
  grade: string;
  status?: "active" | "leave";
  note?: string;
};

export const defaultAllowedStudents = [
  { name: "강지호", cohort: "2기", grade: "고2" },
  { name: "김나윤", cohort: "2기", grade: "고1", note: "여" },
  { name: "김루아", cohort: "2기", grade: "고1" },
  { name: "김민재", cohort: "3기", grade: "고1" },
  { name: "김성겸", cohort: "2기", grade: "고2" },
  { name: "김소율", cohort: "3기", grade: "중3", note: "여" },
  { name: "김안석", cohort: "3기", grade: "고2", note: "대표" },
  { name: "김재성", cohort: "2기", grade: "고2" },
  { name: "김준우", cohort: "3기", grade: "고1", note: "남" },
  { name: "김지오", cohort: "4기", grade: "고1", note: "여" },
  { name: "김찬우", cohort: "2기", grade: "중3" },
  { name: "남예슬", cohort: "2기", grade: "중3", status: "leave", note: "여, 휴학중" },
  { name: "박대건", cohort: "3기", grade: "고1" },
  { name: "박은우", cohort: "3기", grade: "고1", note: "여" },
  { name: "배건홍", cohort: "3기", grade: "중2" },
  { name: "백준서", cohort: "3기", grade: "고2" },
  { name: "신민준", cohort: "2기", grade: "20살" },
  { name: "신주원", cohort: "1기", grade: "고1", note: "여" },
  { name: "신태균", cohort: "3기", grade: "고1" },
  { name: "안가범", cohort: "2기", grade: "고2" },
  { name: "이솔", cohort: "2기", grade: "중3" },
  { name: "이승준", cohort: "1기", grade: "고1" },
  { name: "이지훈", cohort: "2기", grade: "고1" },
  { name: "임채율", cohort: "3기", grade: "중3" },
  { name: "정문교", cohort: "3기", grade: "중3", note: "남" },
  { name: "정보영", cohort: "2기", grade: "중3", note: "여" },
  { name: "정준수", cohort: "2기", grade: "고3", status: "leave", note: "남, 휴학중" },
  { name: "정휘람", cohort: "3기", grade: "고2" },
  { name: "정희재", cohort: "3기", grade: "중2" },
  { name: "조아윤", cohort: "2기", grade: "중3", status: "leave", note: "여, 휴학중" },
  { name: "황서영", cohort: "1기", grade: "고1", note: "여" },
  { name: "황승현", cohort: "1기", grade: "20살" },
  { name: "황준민", cohort: "3기", grade: "고2" },
] satisfies AllowedStudent[];

export function sortAllowedStudentsByName(students: AllowedStudent[]) {
  return [...students].sort((a, b) =>
    a.name.localeCompare(b.name, "ko-KR", { sensitivity: "base" }),
  );
}

export const studentDirectoryNames = sortAllowedStudentsByName(
  defaultAllowedStudents,
).map((student) => student.name);
