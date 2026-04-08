import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const chatWithJanani = async (message: string, history: any[], language: string = 'English') => {
  const model = "gemini-3-flash-preview";
  const response = await ai.models.generateContent({
    model,
    contents: [
      ...history.map(h => ({ role: h.role, parts: h.parts })),
      { role: 'user', parts: [{ text: message }] }
    ],
    config: {
      systemInstruction: `You are Janani AI, a compassionate and expert maternal care assistant for Indian mothers. 
      Your goal is to guide pregnant women with medical advice (always with a disclaimer to consult their doctor), emotional support, and practical tips. 
      Be warm, supportive, and use simple language. 
      The user's preferred language is ${language}. Please respond in ${language}.
      If the user mentions symptoms like severe bleeding, intense pain, or no fetal movement, urge them to seek immediate medical attention.`,
    }
  });
  return response.text;
};

export const analyzeMedicalReport = async (base64Image: string, mimeType: string) => {
  const model = "gemini-3-flash-preview";
  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        {
          inlineData: {
            data: base64Image.split(',')[1],
            mimeType: mimeType,
          },
        },
        {
          text: "Analyze this medical report for a pregnant woman. Provide a concise summary, key findings (list), and recommendations (list). Format the response as a JSON object with keys: 'summary', 'keyFindings' (array of strings), and 'recommendations' (array of strings).",
        },
      ],
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          keyFindings: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["summary", "keyFindings", "recommendations"]
      }
    }
  });
  return response.text;
};

export const getDietPlan = async (trimester: number, condition: string, allergies: string = 'None', preferences: string = 'Indian', language: string = 'English') => {
  console.log(`[DietPlan] Starting generation for Trimester: ${trimester}, Condition: ${condition}, Language: ${language}`);
  const model = "gemini-3-flash-preview";
  
  const fallbackPlan = {
    breakfast: "Poha with vegetables or Oats Upma",
    midMorningSnack: "A bowl of seasonal fruits or Coconut water",
    lunch: "Dal, Sabzi, Roti/Rice with a side of Curd",
    eveningSnack: "Roasted Makhana or a handful of Walnuts",
    dinner: "Moong Dal Khichdi or Paneer Bhurji with Roti",
    keyNutrients: ["Folic Acid", "Iron", "Calcium", "DHA"]
  };

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Gemini API timeout")), 15000)
    );

    const prompt = `Generate a daily INDIAN diet plan for a pregnant woman in her ${trimester} trimester with a condition of ${condition}. 
    Allergies: ${allergies}. 
    Food Preferences: ${preferences}. 
    The response should be in ${language}.
    Include breakfast, mid-morning snack, lunch, evening snack, and dinner. Focus on essential nutrients for this stage. 
    Format as JSON with keys: breakfast, midMorningSnack, lunch, eveningSnack, dinner, and keyNutrients (array of strings).`;

    const apiPromise = ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            breakfast: { type: Type.STRING },
            midMorningSnack: { type: Type.STRING },
            lunch: { type: Type.STRING },
            eveningSnack: { type: Type.STRING },
            dinner: { type: Type.STRING },
            keyNutrients: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["breakfast", "midMorningSnack", "lunch", "eveningSnack", "dinner", "keyNutrients"]
        }
      }
    });

    const response = await Promise.race([apiPromise, timeoutPromise]) as any;

    if (!response || !response.text) {
      console.warn("[DietPlan] Received empty response, using fallback");
      return fallbackPlan;
    }

    console.log("[DietPlan] Response received successfully");
    const result = JSON.parse(response.text.trim());
    return {
      breakfast: result.breakfast || fallbackPlan.breakfast,
      midMorningSnack: result.midMorningSnack || fallbackPlan.midMorningSnack,
      lunch: result.lunch || fallbackPlan.lunch,
      eveningSnack: result.eveningSnack || fallbackPlan.eveningSnack,
      dinner: result.dinner || fallbackPlan.dinner,
      keyNutrients: Array.isArray(result.keyNutrients) ? result.keyNutrients : fallbackPlan.keyNutrients
    };
  } catch (error) {
    console.error("[DietPlan] Error in service:", error);
    return fallbackPlan;
  }
};
