export class SkillNameTakenError extends Error {
  constructor(readonly skillName: string) {
    super('Another skill already uses this name');
    this.name = 'SkillNameTakenError';
  }
}
