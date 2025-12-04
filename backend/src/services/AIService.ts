import OpenAI from 'openai';
import { RFP, Proposal, Comparison } from '../types';

export interface ParsedRFP {
  structuredData: RFP['structuredData'];
  missingFields: string[];
  confidence: number;
}

export interface ParsedProposal {
  extractedData: Proposal['extractedData'];
  confidence: number;
}

export class AIService {
  private client: OpenAI;
  private timeout: number;
  private maxRetries: number;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is required');
    }

    this.client = new OpenAI({
      apiKey,
      timeout: parseInt(process.env.AI_TIMEOUT_MS || '30000', 10),
      maxRetries: parseInt(process.env.AI_MAX_RETRIES || '3', 10),
    });

    this.timeout = parseInt(process.env.AI_TIMEOUT_MS || '30000', 10);
    this.maxRetries = parseInt(process.env.AI_MAX_RETRIES || '3', 10);
  }

  async parseRFPFromText(text: string): Promise<ParsedRFP> {
    try {
      const prompt = `You are an AI assistant that extracts structured procurement information from natural language descriptions.

Extract the following information from the text below:
- items: Array of items with name, quantity, and specifications
- budget: Total budget amount (number)
- currency: Currency code (e.g., USD, EUR)
- deliveryTimeline: When delivery is expected (string)
- paymentTerms: Payment terms and conditions (string)
- warrantyRequirements: Warranty requirements (string)
- additionalTerms: Any additional terms or conditions (optional string)

If any required field is missing or unclear, note it in the missingFields array.
Provide a confidence score (0-1) indicating how confident you are in the extraction.

Text to parse:
${text}

Respond with a JSON object in this exact format:
{
  "structuredData": {
    "items": [{"name": "string", "quantity": number, "specifications": "string"}],
    "budget": number,
    "currency": "string",
    "deliveryTimeline": "string",
    "paymentTerms": "string",
    "warrantyRequirements": "string",
    "additionalTerms": "string"
  },
  "missingFields": ["field1", "field2"],
  "confidence": 0.95
}`;

      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that extracts structured data from text. Always respond with valid JSON.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI API');
      }

      const parsed = JSON.parse(content);
      
      // Validate the response structure
      if (!parsed.structuredData || !parsed.hasOwnProperty('confidence')) {
        throw new Error('Invalid response format from AI');
      }

      return {
        structuredData: parsed.structuredData,
        missingFields: parsed.missingFields || [],
        confidence: parsed.confidence,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('timeout') || error.message.includes('timed out')) {
          // Log timeout event for monitoring
          console.error(`[AI Service Timeout] parseRFPFromText exceeded ${this.timeout}ms timeout`, {
            timestamp: new Date().toISOString(),
            operation: 'parseRFPFromText',
            timeout: this.timeout,
            textLength: text.length,
          });
          throw new Error(`AI service timeout: The request took longer than ${this.timeout}ms to complete. Please try again or simplify your input.`);
        }
        throw new Error(`Failed to parse RFP from text: ${error.message}`);
      }
      throw error;
    }
  }

  async extractProposalData(emailContent: string): Promise<ParsedProposal> {
    try {
      const prompt = `You are an AI assistant that extracts structured proposal information from vendor emails.

Extract the following information from the email content below. The email may be in various formats including free-form text, tables, or bullet points:
- items: Array of items with name, unitPrice, totalPrice, and optional specifications
- totalPrice: Total price for all items (number)
- currency: Currency code (e.g., USD, EUR)
- deliveryTimeline: Delivery timeline offered (string)
- paymentTerms: Payment terms offered (string)
- warrantyOffered: Warranty information (string)
- additionalConditions: Any additional conditions or notes (optional string)

Provide a confidence score (0-1) indicating how confident you are in the extraction.

Email content:
${emailContent}

Respond with a JSON object in this exact format:
{
  "extractedData": {
    "items": [{"name": "string", "unitPrice": number, "totalPrice": number, "specifications": "string"}],
    "totalPrice": number,
    "currency": "string",
    "deliveryTimeline": "string",
    "paymentTerms": "string",
    "warrantyOffered": "string",
    "additionalConditions": "string"
  },
  "confidence": 0.95
}`;

      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that extracts structured data from vendor proposal emails. Always respond with valid JSON. Be flexible with different formats.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI API');
      }

      const parsed = JSON.parse(content);
      
      // Validate the response structure
      if (!parsed.extractedData || !parsed.hasOwnProperty('confidence')) {
        throw new Error('Invalid response format from AI');
      }

      return {
        extractedData: parsed.extractedData,
        confidence: parsed.confidence,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('timeout') || error.message.includes('timed out')) {
          // Log timeout event for monitoring
          console.error(`[AI Service Timeout] extractProposalData exceeded ${this.timeout}ms timeout`, {
            timestamp: new Date().toISOString(),
            operation: 'extractProposalData',
            timeout: this.timeout,
            contentLength: emailContent.length,
          });
          throw new Error(`AI service timeout: The request took longer than ${this.timeout}ms to complete. The email content may be too large or complex.`);
        }
        throw new Error(`Failed to extract proposal data: ${error.message}`);
      }
      throw error;
    }
  }

  async compareProposals(rfp: RFP, proposals: Proposal[]): Promise<Comparison> {
    try {
      if (proposals.length === 0) {
        throw new Error('No proposals to compare');
      }

      // Prepare data for AI analysis
      const rfpRequirements = {
        items: rfp.structuredData.items,
        budget: rfp.structuredData.budget,
        currency: rfp.structuredData.currency,
        deliveryTimeline: rfp.structuredData.deliveryTimeline,
        paymentTerms: rfp.structuredData.paymentTerms,
        warrantyRequirements: rfp.structuredData.warrantyRequirements,
      };

      const proposalSummaries = proposals.map((p) => ({
        proposalId: p.id,
        vendorId: p.vendorId,
        items: p.extractedData.items,
        totalPrice: p.extractedData.totalPrice,
        currency: p.extractedData.currency,
        deliveryTimeline: p.extractedData.deliveryTimeline,
        paymentTerms: p.extractedData.paymentTerms,
        warrantyOffered: p.extractedData.warrantyOffered,
        additionalConditions: p.extractedData.additionalConditions,
      }));

      const prompt = `You are an AI assistant that analyzes and compares vendor proposals for procurement decisions.

RFP Requirements:
${JSON.stringify(rfpRequirements, null, 2)}

Proposals:
${JSON.stringify(proposalSummaries, null, 2)}

Analyze these proposals and provide:
1. Price comparison with rankings (1 = best/lowest)
2. Delivery comparison with estimated days and rankings (1 = fastest)
3. Completeness comparison with scores (0-100) and missing items for each proposal
4. A summary for each proposal highlighting strengths and weaknesses
5. A recommendation for the best vendor with detailed reasoning
6. Alternative options if applicable

Respond with a JSON object in this exact format:
{
  "priceComparison": [
    {"vendorId": "string", "totalPrice": number, "priceRank": number}
  ],
  "deliveryComparison": [
    {"vendorId": "string", "deliveryDays": number, "deliveryRank": number}
  ],
  "completenessComparison": [
    {"vendorId": "string", "score": number, "missingItems": ["item1", "item2"]}
  ],
  "proposalSummaries": [
    {"vendorId": "string", "summary": "string"}
  ],
  "recommendation": {
    "recommendedVendorId": "string",
    "reasoning": "string",
    "alternativeOptions": "string"
  }
}`;

      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that analyzes vendor proposals and provides procurement recommendations. Always respond with valid JSON.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.2,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI API');
      }

      const parsed = JSON.parse(content);
      
      // Validate the response structure
      if (!parsed.priceComparison || !parsed.deliveryComparison || !parsed.completenessComparison || !parsed.recommendation) {
        throw new Error('Invalid response format from AI');
      }

      // Update proposals with AI summaries and completeness scores
      const summaryMap = new Map(
        (parsed.proposalSummaries || []).map((s: any) => [s.vendorId, s.summary])
      );
      const completenessMap = new Map(
        parsed.completenessComparison.map((c: any) => [c.vendorId, c.score])
      );

      const updatedProposals: Proposal[] = proposals.map((p) => {
        const summary = summaryMap.get(p.vendorId);
        const score = completenessMap.get(p.vendorId);
        return {
          ...p,
          aiSummary: typeof summary === 'string' ? summary : 'No summary available',
          completenessScore: typeof score === 'number' ? score : 0,
        };
      });

      // Add vendor names to comparison arrays (we'll need to fetch these from the database in the service layer)
      const priceComparison = parsed.priceComparison.map((pc: any) => ({
        vendorId: pc.vendorId,
        vendorName: '', // Will be populated by the service layer
        totalPrice: pc.totalPrice,
        priceRank: pc.priceRank,
      }));

      const deliveryComparison = parsed.deliveryComparison.map((dc: any) => ({
        vendorId: dc.vendorId,
        vendorName: '', // Will be populated by the service layer
        deliveryDays: dc.deliveryDays,
        deliveryRank: dc.deliveryRank,
      }));

      const completenessComparison = parsed.completenessComparison.map((cc: any) => ({
        vendorId: cc.vendorId,
        vendorName: '', // Will be populated by the service layer
        score: cc.score,
        missingItems: cc.missingItems || [],
      }));

      return {
        rfpId: rfp.id,
        proposals: updatedProposals,
        analysis: {
          priceComparison,
          deliveryComparison,
          completenessComparison,
        },
        recommendation: {
          recommendedVendorId: parsed.recommendation.recommendedVendorId,
          reasoning: parsed.recommendation.reasoning,
          alternativeOptions: parsed.recommendation.alternativeOptions || '',
        },
        generatedAt: new Date(),
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('timeout') || error.message.includes('timed out')) {
          // Log timeout event for monitoring
          console.error(`[AI Service Timeout] compareProposals exceeded ${this.timeout}ms timeout`, {
            timestamp: new Date().toISOString(),
            operation: 'compareProposals',
            timeout: this.timeout,
            proposalCount: proposals.length,
            rfpId: rfp.id,
          });
          throw new Error(`AI service timeout: The comparison request took longer than ${this.timeout}ms to complete. Try comparing fewer proposals or increase the timeout setting.`);
        }
        throw new Error(`Failed to compare proposals: ${error.message}`);
      }
      throw error;
    }
  }
}
