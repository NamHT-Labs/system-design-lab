import { Type, type Static } from '@sinclair/typebox';

export const LanguageSchema = Type.Union([Type.Literal('en'), Type.Literal('vi')]);

export const AnalyzeInterviewBodySchema = Type.Object({
  jobTitle: Type.String({ minLength: 1, maxLength: 200 }),
  jd: Type.String({ maxLength: 20000 }),
  cv: Type.String({ maxLength: 20000 }),
  language: Type.Optional(LanguageSchema),
});
export type AnalyzeInterviewBody = Static<typeof AnalyzeInterviewBodySchema>;

export const TranscriptEntrySchema = Type.Object({
  role: Type.Union([Type.Literal('ai'), Type.Literal('user')]),
  text: Type.String(),
  phase: Type.Integer({ minimum: 1, maximum: 5 }),
});

export const InterviewTurnBodySchema = Type.Object({
  jobTitle: Type.String({ minLength: 1, maxLength: 200 }),
  activePhaseTitle: Type.String({ minLength: 1, maxLength: 200 }),
  history: Type.Array(TranscriptEntrySchema),
  currentRetries: Type.Optional(Type.Integer({ minimum: 0, maximum: 10 })),
  language: Type.Optional(LanguageSchema),
});
export type InterviewTurnBody = Static<typeof InterviewTurnBodySchema>;

export const GradeInterviewBodySchema = Type.Object({
  jobTitle: Type.String({ minLength: 1, maxLength: 200 }),
  history: Type.Array(TranscriptEntrySchema),
  strengths: Type.Optional(Type.Array(Type.String())),
  gaps: Type.Optional(Type.Array(Type.String())),
  language: Type.Optional(LanguageSchema),
});
export type GradeInterviewBody = Static<typeof GradeInterviewBodySchema>;

export const CreateInterviewSessionBodySchema = Type.Object({
  learnerId: Type.String({ minLength: 1, maxLength: 128 }),
  jobId: Type.String({ minLength: 1, maxLength: 64 }),
  jobTitle: Type.String({ minLength: 1, maxLength: 200 }),
  language: Type.Optional(LanguageSchema),
  matchScore: Type.Integer({ minimum: 0, maximum: 100 }),
  overallScore: Type.Optional(Type.Integer({ minimum: 0, maximum: 100 })),
  verdict: Type.Optional(Type.String({ maxLength: 64 })),
  transcript: Type.Optional(Type.Array(TranscriptEntrySchema)),
  scorecard: Type.Optional(Type.Unknown()),
});
export type CreateInterviewSessionBody = Static<typeof CreateInterviewSessionBodySchema>;
