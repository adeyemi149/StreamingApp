
const axios = require('axios');
const cheerio = require('cheerio');


async function scrapeUrl(url) {
  try {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 10000
    });

    const $ = cheerio.load(response.data);
    
    // Remove script and style elements
    $('script, style, nav, footer, header').remove();
    
    // Extract text content
    const title = $('title').text() || $('h1').first().text() || '';
    const bodyText = $('body').text();
    const cleanedText = cleanText(bodyText);
    
    // Extract metadata
    const description = $('meta[name="description"]').attr('content') || '';
    
    return {
      url,
      title: title.trim(),
      content: cleanedText,
      description: description.trim(),
      metadata: {
        scrapedAt: new Date().toISOString(),
        length: cleanedText.length
      }
    };
  } catch (error) {
    console.error(`Error scraping ${url}:`, error.message);
    return {
      url,
      title: '',
      content: '',
      error: error.message,
      metadata: {}
    };
  }
}


async function scrapeMultipleUrls(urls) {
  const scrapePromises = urls.map(url => scrapeUrl(url));
  const results = await Promise.allSettled(scrapePromises);
  
  return results.map((result, index) => {
    if (result.status === 'fulfilled') {
      return result.value;
    } else {
      return {
        url: urls[index],
        content: '',
        error: result.reason.message,
        metadata: {}
      };
    }
  });
}


function cleanText(text) {
  return text
    .replace(/\s+/g, ' ')           // Replace multiple spaces with single space
    .replace(/\n+/g, '\n')          // Replace multiple newlines with single newline
    .replace(/\t+/g, ' ')           // Replace tabs with spaces
    .trim();                        // Remove leading/trailing whitespace
}

async function scrapeFromQuery(query, maxResults = 3) {
  try {
    console.log(`Searching Google for: "${query}"`);
    
    const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
    
    if (!apiKey || !searchEngineId) {
      console.error('Google Search API credentials not found in environment variables');
      return [];
    }
    
    // Call Google Custom Search API
    const searchUrl = 'https://www.googleapis.com/customsearch/v1';
    const response = await axios.get(searchUrl, {
      params: {
        key: apiKey,
        cx: searchEngineId,
        q: query,
        num: maxResults
      }
    });
    
    if (!response.data.items || response.data.items.length === 0) {
      console.log('No search results found');
      return [];
    }
    
    // Extract URLs from search results
    const urls = response.data.items.map(item => item.link);
    console.log(`Found ${urls.length} URLs, scraping...`);
    
    // Scrape all URLs
    const scrapedDocs = await scrapeMultipleUrls(urls);
    
    return scrapedDocs;
  } catch (error) {
    console.error('Error in scrapeFromQuery:', error.message);
    if (error.response) {
      console.error('API Error:', error.response.data);
    }
    return [];
  }
}

module.exports = {
  scrapeUrl,
  scrapeMultipleUrls,
  cleanText,
  scrapeFromQuery
};
