import 'dotenv/config';
import { GoogleGenerativeAI } from "@google/generative-ai";
import * as XLSX from "xlsx";
import * as readline from "readline";

// Initialize the API client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const FILE = "search_results.xlsx";

async function search(query) {
  // Use 'gemini-2.5-flash' directly as the standard identifier
  const modelName = "gemini-2.5-flash"; 
  
  // Adjusted prompt to let Gemini naturally summarize the search metadata 
  const prompt = `Synthesize the top search results for: "${query}". 
Provide a clean summary following this strict format, with no markdown formatting or backticks:
URL: <the main source url>
TITLE: <page title>
SNIPPET: <one sentence description>`;

  try {
    // 1. Initialize the model with the Google Search grounding tool enabled
    const model = genAI.getGenerativeModel({ 
      model: modelName, 
      tools: [{ googleSearch: {} }] 
    });
    
    // 2. Fetch the response
    const result = await model.generateContent(prompt);
    const text = result.response.text();

    // 3. Robust parsing via regex for plain lines instead of brittle JSON blocks
    const urlMatch = text.match(/URL:\s*(https?:\/\/\S+)/i);
    const titleMatch = text.match(/TITLE:\s*(.+)/i);
    const snippetMatch = text.match(/SNIPPET:\s*(.+)/i);

    return {
      url: urlMatch ? urlMatch[1].trim() : "No URL found",
      title: titleMatch ? titleMatch[1].trim() : "No Title found",
      snippet: snippetMatch ? snippetMatch[1].trim() : "No Snippet found"
    };

  } catch (err) {
    // Catch-all fallbacks to keep your loop running smoothly
    console.error(`Debug internal error: ${err.message}`);
    return { url: "", title: "Error fetching result", snippet: err.message };
  }
}

function saveToExcel(rows) {
  const data = [
    ["#", "Query", "URL", "Title", "Snippet", "Timestamp"],
    ...rows.map((r, i) => [
      i + 1, r.query, r.url, r.title, r.snippet, r.timestamp,
    ]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = [
    { wch: 4 }, { wch: 35 }, { wch: 50 },
    { wch: 40 }, { wch: 60 }, { wch: 22 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Search Results");
  XLSX.writeFile(wb, FILE);
  console.log(`\n✅ Saved to ${FILE} (${rows.length} rows)\n`);
}

async function main() {
  const rows = [];
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const ask = (q) => new Promise((res) => rl.question(q, res));

  console.log('\n🤖 AI Search Agent (Gemini)');
  console.log('Type a query, "export" to save to Excel, "quit" to exit\n');

  while (true) {
    const input = (await ask("Query > ")).trim();
    if (!input) continue;

    if (input === "quit") {
      rl.close();
      break;
    }

    if (input === "export") {
      if (rows.length === 0) console.log("   Nothing to export yet.\n");
      else saveToExcel(rows);
      continue;
    }

    console.log("   🔍 Searching Google...");
    try {
      const result = await search(input);
      const row = {
        query: input,
        ...result,
        timestamp: new Date().toLocaleString(),
      };
      rows.push(row);
      console.log(`   ✅ [${rows.length}] ${result.title}`);
      console.log(`      ${result.url}\n`);
    } catch (e) {
      console.error("   ❌ Error:", e.message, "\n");
    }
  }

  if (rows.length) saveToExcel(rows);
}

main();