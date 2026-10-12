export interface CallAnalyticsSummary {
    totalWords: number;
    positiveWords: number;
    negativeWords: number;
    totalFrequency: number;
    positiveFrequency: number;
    negativeFrequency: number;
}
export interface CallAnalyticsResponse {
    positive: Record<string, number>;
    negative: Record<string, number>;
}

export const MOCK_CALL_ANALYTICS_RESPONSE: CallAnalyticsResponse = {
    positive: {
        Happy: 23,
        love: 2,
        strong: 11,
        excellent: 30,
        good: 45,
        satisfactory: 20,
        delightful: 15,
        nice: 25
    },
    negative: {
        sad: 3,
        anger: 4,
        hate: 9,
        bad: 15,
        poor: 20,
        worst: 10,
        terrible: 5,
        awful: 2,
        unhappy: 8
    }
}