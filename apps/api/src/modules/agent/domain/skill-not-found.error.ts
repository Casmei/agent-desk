export class SkillNotFoundError extends Error {
  constructor(readonly skillId: string) {
    super('Skill not found');
    this.name = 'SkillNotFoundError';
  }
}
