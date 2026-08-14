from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from transformers import pipeline
import pandas as pd
import io

# Initialize the FastAPI server
app = FastAPI(title="FinSight AI Backend", version="2.0")

# Security setting: Allow your frontend (HTML/JS) to talk to this Python server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------
# INITIALIZE THE AI MODEL (FinBERT)
# Note: The very first time you run this script, it will 
# download the model (~400MB) from HuggingFace. 
# ---------------------------------------------------------
print("==================================================")
print("🧠 Loading FinBERT Financial AI Model...")
print("This may take a minute on the first run. Please wait.")
sentiment_analyzer = pipeline("text-classification", model="ProsusAI/finbert")
print("✅ FinBERT Model Loaded and Ready!")
print("==================================================")


@app.post("/api/analyze_market_data")
async def analyze_market_data(file: UploadFile = File(...)):
    """
    Endpoint that receives a CSV file, reads the financial news headlines,
    analyzes them with FinBERT, and returns the charting data.
    """
    # 1. Validate it's a CSV file
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Invalid format. Only CSV files are supported.")
    
    try:
        # 2. Read the CSV file from memory
        contents = await file.read()
        df = pd.read_csv(io.StringIO(contents.decode('utf-8')))
        
        # 3. Check for the required columns
        required_cols = ['Date', 'Price', 'Headline']
        for col in required_cols:
            if col not in df.columns:
                raise HTTPException(status_code=400, detail=f"CSV is missing required column: '{col}'")
        
        # Limit to the last 40 rows so the local AI processes it instantly
        df = df.tail(40).reset_index(drop=True)
        
        chart_data = []
        positive_count = 0
        negative_count = 0
        
        # 4. Process each row through the AI
        for index, row in df.iterrows():
            headline = str(row['Headline'])
            
            # Ask FinBERT what it thinks of this headline
            result = sentiment_analyzer(headline)[0]
            label = result['label'] # Returns 'positive', 'negative', or 'neutral'
            score = round(result['score'] * 100, 2) # Convert to percentage
            
            if label == 'positive': 
                positive_count += 1
            elif label == 'negative': 
                negative_count += 1
            
            # Format the exact data structure needed by ApexCharts in the frontend
            chart_data.append({
                "x": str(row['Date']),
                "y": float(row['Price']),
                "headline": headline,
                "sentiment_label": label.upper(),
                "sentiment_score": score
            })
            
        # 5. Generate an overarching AI trading signal based on the news ratio
        recommendation = "HOLD (NEUTRAL)"
        if positive_count > negative_count + 2: 
            recommendation = "STRONG BUY"
        elif negative_count > positive_count + 2: 
            recommendation = "STRONG SELL"
            
        # 6. Send everything back to the JavaScript frontend
        return {
            "status": "success",
            "recommendation": recommendation,
            "data": chart_data
        }
        
    except Exception as e:
        print(f"Server Error: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while processing the file.")

# Run the server
if __name__ == "__main__":
    import uvicorn
    # Runs on localhost (127.0.0.1) at port 8000
    uvicorn.run(app, host="127.0.0.1", port=8000)