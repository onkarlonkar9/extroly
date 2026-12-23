import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../infrastructure/database/database.service';

// Simple keyword-based toxicity detector for MVP.
// Flags content containing known toxic patterns for human review.
// Replace with LLM-based classifier in Phase 3 when scale demands it.

const TOXIC_PATTERNS = [
  /\b(fuck|shit|asshole|bitch|bastard|dick|pussy|cunt)\b/i,
  /\b(kill|murder|rape|threaten|harm)\s+(you|him|her|them)\b/i,
  /\b(stupid|idiot|moron|loser|worthless)\b/i,
];

@Injectable()
export class ToxicityModerationService {
  private readonly logger = new Logger(ToxicityModerationService.name);

  constructor(private readonly database: DatabaseService) {}

  /**
   * Score content for toxicity. Returns 0 (clean) to 1 (highly toxic).
   * Uses keyword matching for MVP; replace with ML model later.
   */
  scoreContent(text: string): { score: number; flagged: boolean; matchedPatterns: string[] } {
    const matched: string[] = [];
    let score = 0;

    for (const pattern of TOXIC_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        matched.push(match[0]);
        score += 0.3;
      }
    }

    // Cap at 1.0
    score = Math.min(score, 1.0);
    const flagged = score >= 0.3;

    return { score, flagged, matchedPatterns: matched };
  }

  /**
   * Check if content should be auto-flagged for review.
   */
  shouldFlag(text: string): boolean {
    return this.scoreContent(text).flagged;
  }
}
