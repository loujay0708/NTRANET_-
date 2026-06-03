import { test, expect } from "@playwright/test";
import {
  defaultAllowedStudents,
  sortAllowedStudentsByName,
  studentDirectoryNames,
} from "../../src/lib/student-roster";

test.describe("student roster", () => {
  test("includes the full signup roster in Korean dictionary order", () => {
    const sortedNames = sortAllowedStudentsByName(defaultAllowedStudents).map(
      (student) => student.name,
    );

    expect(studentDirectoryNames).toEqual(sortedNames);
    expect(studentDirectoryNames).toContain("김준우");
    expect(studentDirectoryNames).toContain("정문교");
    expect(studentDirectoryNames).toEqual(
      [...studentDirectoryNames].sort((a, b) =>
        a.localeCompare(b, "ko-KR", { sensitivity: "base" }),
      ),
    );
  });

  test("keeps newly added students with current grade metadata", () => {
    expect(defaultAllowedStudents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "김준우",
          cohort: "3기",
          grade: "고1",
          note: "남",
        }),
        expect.objectContaining({
          name: "정문교",
          cohort: "3기",
          grade: "중3",
          note: "남",
        }),
      ]),
    );
  });
});
