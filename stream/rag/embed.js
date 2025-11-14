
const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI = null;

function getGeminiClient() {
  if (!genAI) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return genAI;
}

async function generateEmbedding(text) {
  try {
    if (!text || text.trim().length === 0) {
      throw new Error('Text cannot be empty');
    }

    const client = getGeminiClient();
    const model = client.getGenerativeModel({ model: 'text-embedding-004' });
    
    const result = await model.embedContent(text);
    return result.embedding.values;
  } catch (error) {
    console.error('Error generating embedding:', error.message);
    throw error;
  }
}

async function generateBatchEmbeddings(texts) {
  try {
    if (!texts || texts.length === 0) {
      return [];
    }

    // Filter out empty texts
    const validTexts = texts.filter(t => t && t.trim().length > 0);
    
    if (validTexts.length === 0) {
      return [];
    }

    // Gemini doesn't support batch embeddings, so we'll do them one by one
    const client = getGeminiClient();
    const model = client.getGenerativeModel({ model: 'text-embedding-004' });
    
    const embeddings = [];
    for (const text of validTexts) {
      const result = await model.embedContent(text);
      embeddings.push(result.embedding.values);
    }

    return embeddings;
  } catch (error) {
    console.error('Error generating batch embeddings:', error.message);
    throw error;
  }
}

function chunkText(text, chunkSize = 1000, overlap = 200) {
  const chunks = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    const chunk = text.slice(start, end);
    chunks.push(chunk.trim());
    start += chunkSize - overlap;
  }

  return chunks;
}


async function storeEmbeddings(documents) {
  // In-memory storage 
  if (!global.vectorStore) {
    global.vectorStore = [];
  }

  documents.forEach(doc => {
    global.vectorStore.push(doc);
  });

  console.log(`Stored ${documents.length} documents in vector store. Total: ${global.vectorStore.length}`);
  return true;
}


async function embedDocuments(scrapedDocs) {
  const embeddedDocs = [];

  for (const doc of scrapedDocs) {
    if (!doc.content || doc.content.length === 0) {
      continue;
    }

    // Chunk the document
    const chunks = chunkText(doc.content, 1000, 200);

    // Generate embeddings for each chunk
    for (let i = 0; i < chunks.length; i++) {
      try {
        const embedding = await generateEmbedding(chunks[i]);
        
        embeddedDocs.push({
          id: `${doc.url}_chunk_${i}`,
          url: doc.url,
          title: doc.title,
          content: chunks[i],
          chunkIndex: i,
          totalChunks: chunks.length,
          embedding: embedding,
          metadata: {
            ...doc.metadata,
            chunkSize: chunks[i].length
          }
        });
      } catch (error) {
        console.error(`Error embedding chunk ${i} of ${doc.url}:`, error.message);
      }
    }
  }

  return embeddedDocs;
}

module.exports = {
  generateEmbedding,
  generateBatchEmbeddings,
  chunkText,
  storeEmbeddings,
  embedDocuments
};
