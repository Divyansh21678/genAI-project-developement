import { GoogleGenAI, Type } from "@google/genai";
import { Product, Interaction } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function getRecommendations(
  userInteractions: Interaction[],
  allProducts: Product[]
): Promise<string[]> {
  if (userInteractions.length === 0) {
    // Default recommendations if no history
    return allProducts.slice(0, 3).map(p => p.id);
  }

  const interactionSummary = userInteractions.map(i => {
    const product = allProducts.find(p => p.id === i.productId);
    return `${i.type} on ${product?.name} (${product?.category}, tags: ${product?.tags.join(', ')})`;
  }).join('\n');

  const productList = allProducts.map(p => 
    `ID: ${p.id}, Name: ${p.name}, Category: ${p.category}, Tags: ${p.tags.join(', ')}`
  ).join('\n');

  const prompt = `
    Based on the following user interaction history:
    ${interactionSummary}

    And the available product list:
    ${productList}

    Recommend the top 4 product IDs that the user is most likely to be interested in.
    Prioritize products similar to those they ordered or clicked frequently.
    Return ONLY a JSON array of product IDs.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });

    const recommendedIds = JSON.parse(response.text || '[]');
    return recommendedIds;
  } catch (error) {
    console.error("Error getting recommendations from Gemini", error);
    return allProducts.slice(0, 4).map(p => p.id);
  }
}
