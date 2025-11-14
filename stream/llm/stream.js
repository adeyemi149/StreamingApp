
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { sendSSEData } = require('../utils/sse');

let genAI = null;

function getGeminiClient() {
  if (!genAI) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return genAI;
}

async function streamLLMResponse(prompt, contextDocs, res) {
  try {
    // Determine if we have context
    const hasContext = contextDocs && contextDocs.length > 0;

    let promptText;
    
    if (hasContext) {
      // Build prompt with RAG context
      promptText = buildPromptWithContext(prompt, contextDocs);
      
      sendSSEData(res, { 
        type: 'context', 
        message: `Using ${contextDocs.length} relevant document chunks`,
        sources: contextDocs.map(doc => ({
          url: doc.url,
          title: doc.title,
          score: doc.score?.toFixed(3)
        }))
      });
    } else {
      // Fallback to LLM without context
      sendSSEData(res, { 
        type: 'fallback', 
        message: 'No relevant context found. Using general knowledge to answer.'
      });

      promptText = prompt;
    }

    // Stream response from Gemini
    const client = getGeminiClient();
    
    // Get the model
    const model = client.getGenerativeModel({ 
      model: 'gemini-2.0-flash',
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1000,
      }
    });

    sendSSEData(res, { type: 'start', message: 'Generating answer...' });

    // Generate streaming response
    const result = await model.generateContentStream(promptText);

    // Stream each chunk
    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      if (chunkText) {
        sendSSEData(res, { type: 'token', content: chunkText });
      }
    }

    sendSSEData(res, { type: 'done', message: 'Answer complete' });

  } catch (error) {
    console.error('Error in streamLLMResponse:', error.message);
    sendSSEData(res, { 
      type: 'error', 
      message: error.message || 'Failed to generate response' 
    });
  }
}

function buildPromptWithContext(query, contextDocs) {
  const contextText = contextDocs
    .map((doc, id) => {
      return `[Source ${id + 1}: ${doc.title || doc.url}]\n${doc.content}\n`;
    })
    .join('\n---\n\n');

  return `Context Information:
${contextText}

---

Question: ${query}

Please answer the question based on the context provided above. If the context doesn't contain relevant information to answer the question, please state that and provide a general answer based on your knowledge.`;
}

async function* callLLMStream(prompt, options = {}) {
  try {
    const client = getGeminiClient();
    const model = client.getGenerativeModel({ 
      model: options.model || 'gemini-2.0-flash',
      generationConfig: {
        temperature: options.temperature || 0.7,
        maxOutputTokens: options.maxTokens || 1000,
      }
    });

    const result = await model.generateContentStream(prompt);

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        yield text;
      }
    }
  } catch (error) {
    console.error('Error in callLLMStream:', error.message);
    throw error;
  }
}

module.exports = {
  streamLLMResponse,
  buildPromptWithContext,
  callLLMStream
};
