
const { generateEmbedding } = require('./embed');
const { cosineSimilarity } = require('../utils/similarity');

async function semanticSearch(query, documents = null, topK = 5) {
  try {
    // Generate embedding for the query
    console.log('Generating query embedding...');
    const queryEmbedding = await generateEmbedding(query);

    // Get documents to search from
    const docsToSearch = documents || global.vectorStore || [];
    
    if (docsToSearch.length === 0) {
      console.log('No documents in vector store');
      return [];
    }

    console.log(`Searching ${docsToSearch.length} document chunks...`);

    // Calculate similarity scores
    const results = docsToSearch
      .filter(doc => doc.embedding && doc.embedding.length > 0)
      .map(doc => ({
        ...doc,
        score: cosineSimilarity(queryEmbedding, doc.embedding)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    console.log(`Found ${results.length} relevant chunks`);
    
    return results;
  } catch (error) {
    console.error('Error in semantic search:', error.message);
    return [];
  }
}

async function retrieveDocuments(embedding, topK = 5) {
  try {
    const vectorStore = global.vectorStore || [];
    
    if (vectorStore.length === 0) {
      return [];
    }

    const results = vectorStore
      .filter(doc => doc.embedding && doc.embedding.length > 0)
      .map(doc => ({
        ...doc,
        score: cosineSimilarity(embedding, doc.embedding)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return results;
  } catch (error) {
    console.error('Error retrieving documents:', error.message);
    return [];
  }
}

function rerankDocuments(query, documents) {
  // Simple reranking based on title match and score
  return documents.sort((a, b) => {
    const aHasKeywords = query.toLowerCase().split(' ').some(word => 
      a.title.toLowerCase().includes(word) || a.content.toLowerCase().includes(word)
    );
    const bHasKeywords = query.toLowerCase().split(' ').some(word => 
      b.title.toLowerCase().includes(word) || b.content.toLowerCase().includes(word)
    );

    if (aHasKeywords && !bHasKeywords) return -1;
    if (!aHasKeywords && bHasKeywords) return 1;
    
    return b.score - a.score;
  });
}

function clearVectorStore() {
  global.vectorStore = [];
  console.log('Vector store cleared');
}

module.exports = {
  semanticSearch,
  retrieveDocuments,
  rerankDocuments,
  clearVectorStore
};
