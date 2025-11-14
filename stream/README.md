# Stream - RAG-based LLM Streaming Server

A Node.js Express server that implements RAG (Retrieval-Augmented Generation) with LLM streaming capabilities.

## 📁 Project Structure

```
stream/
├── package.json          # Project dependencies and scripts
├── server.js             # Main server entry point
├── .env                  # Environment variables and API keys
├── rag/                  # RAG pipeline components
│   ├── scrape.js        # Web scraping utilities
│   ├── embed.js         # Embedding generation
│   └── search.js        # Semantic search
├── llm/                  # LLM integration
│   └── stream.js        # LLM streaming utilities
├── utils/                # Utility functions
│   ├── sse.js           # Server-Sent Events helpers
│   └── similarity.js    # Vector similarity calculations
├── routes/               # API routes
│   └── answerRoute.js   # Q&A endpoint
└── README.md            # This file
```


## 📝 TODO

- [✅] Implement web scraping logic
- [ ] Add embedding generation with OpenAI/Anthropic
- [ ] Integrate vector database (Pinecone, Weaviate, etc.)
- [ ] Implement LLM streaming with OpenAI/Anthropic
- [ ] Add authentication and rate limiting
- [ ] Add error handling and logging
- [ ] Write tests

## 📄 License

ISC
