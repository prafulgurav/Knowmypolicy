// Age helpers.

export function ageFromDob(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export function ageBand(age: number | null): string {
  if (age == null) return 'unknown age';
  if (age < 30) return 'under 30';
  if (age < 40) return '30s';
  if (age < 46) return 'early 40s';
  if (age < 56) return 'late 40s–50s';
  if (age < 61) return 'late 50s';
  return '60+';
}
