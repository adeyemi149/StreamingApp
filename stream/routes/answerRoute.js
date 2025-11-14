/**
 * Answer route handler for RAG-based Q&A
 */

const express = require('express');
const router = express.Router();
const { semanticSearch, clearVectorStore } = require('../rag/search');
const { streamLLMResponse } = require('../llm/stream');
const { initSSE, closeSSE, sendSSEData } = require('../utils/sse');
const { scrapeFromQuery, scrapeMultipleUrls } = require('../rag/scrape');
const { embedDocuments, storeEmbeddings } = require('../rag/embed');

/**
 * POST /api/answer
 */
router.post('/', async (req, res) => {
  try {
    const { query, urls } = req.body;

    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    // Initialize SSE connection
    initSSE(res);

    // Send query confirmation
    sendSSEData(res, { type: 'query', content: query });

    // Step 1: Scrape web content
    let scrapedDocs = [];
    
    if (urls && Array.isArray(urls) && urls.length > 0) {
      // If URLs are provided, scrape them directly
      sendSSEData(res, { type: 'status', message: `Scraping ${urls.length} provided URLs...` });
      scrapedDocs = await scrapeMultipleUrls(urls);
    } else {
      // Otherwise, search and scrape based on query
      sendSSEData(res, { type: 'status', message: 'Searching and scraping web content...' });
      scrapedDocs = await scrapeFromQuery(query);
    }

    // Filter out failed scrapes
    const validDocs = scrapedDocs.filter(doc => doc.content && doc.content.length > 0);
    
    if (validDocs.length === 0) {
      sendSSEData(res, { 
        type: 'warning', 
        message: 'No content scraped. Falling back to LLM general knowledge.' 
      });
      
      // Fallback to LLM without RAG
      await streamLLMResponse(query, [], res);
      closeSSE(res);
      return;
    }
    
    sendSSEData(res, { 
      type: 'scraped', 
      count: validDocs.length,
      docs: validDocs.map(doc => ({ 
        url: doc.url, 
        title: doc.title, 
        length: doc.content.length 
      }))
    });

    // Step 2: Generate embeddings for scraped content
    sendSSEData(res, { 
      type: 'status', 
      message: `Generating embeddings for ${validDocs.length} documents...` 
    });
    
    const embeddedDocs = await embedDocuments(validDocs);
    
    sendSSEData(res, { 
      type: 'embedded', 
      count: embeddedDocs.length,
      message: `Generated ${embeddedDocs.length} document chunks with embeddings`
    });

    // Step 3: Store embeddings in vector database (in-memory)
    await storeEmbeddings(embeddedDocs);

    // Step 4: Perform semantic search to find relevant chunks
    sendSSEData(res, { 
      type: 'status', 
      message: 'Searching for relevant information...' 
    });
    
    const contextDocs = await semanticSearch(query, embeddedDocs, 5);

    if (contextDocs.length === 0) {
      sendSSEData(res, { 
        type: 'warning', 
        message: 'No relevant context found. Using general knowledge.' 
      });
    }

    // Step 5: Stream LLM response with context
    await streamLLMResponse(query, contextDocs, res);

    // Close connection
    closeSSE(res);
    
  } catch (error) {
    console.error('Error in answer route:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error', message: error.message });
    } else {
      sendSSEData(res, { type: 'error', message: error.message });
      closeSSE(res);
    }
  }
});

module.exports = router;
