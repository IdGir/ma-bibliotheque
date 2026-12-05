import teacherBankRaw from './bank-teacher.json';
import studentBankRaw from './bank-student.json';
import { StudentBank, TeacherBank } from '../types/domain';

export const teacherBank = teacherBankRaw as unknown as TeacherBank;
export const studentBank = studentBankRaw as unknown as StudentBank;
