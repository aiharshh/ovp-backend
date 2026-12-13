import axios from "axios";

const GEMINI_EMBEDDING_URL = "https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent";

/**
 * Generates a 768-dimension semantic embedding vector via Gemini API.
 * Returns null on missing key or error so video uploads never fail.
 */

const generateEmbedding = async(text) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if(!apiKey || typeof text !== "string" || !text.trim()){
        return null;
    }

    try{
        const { data } = await axios.post(
            `${GEMINI_EMBEDDING_URL}?key=${apiKey}`,
            {
                model: "models/text-embedding-004",
                content: {
                    parts: [{ text: text.trim().slice(0,2000)}]
                }
            },
            { timeout: 5000 } 
        );
        const values = data?.embedding?.values;
        return Array.isArray(values) && values.length > 0 ? values : null;
    }
    catch (error) {
        console.error("Embedding generation failed: ", error.message);
        return null;
    }
};

export { generateEmbedding };