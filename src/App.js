import React, { useState, useCallback, useMemo } from 'react';
import { Stethoscope, Home, AlertTriangle, Loader2, Zap } from 'lucide-react';

const MODEL_NAME = "gemini-2.5-flash-preview-05-20";
const apiKey = "AIzaSyDyOF6SOFoE2nn8O7xTY5Ne-27aTAaOVaM"; 
const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${apiKey}`;

const responseSchema = {
  type: "OBJECT",
  properties: {
    possibleConditions: { type: "ARRAY", items: { type: "STRING" } },
    recommendation: { type: "STRING", enum: ["Home Remedy/Monitor", "Consult Doctor (Non-Urgent)", "Seek Emergency Care (Urgent)"] },
    triageRationale: { type: "STRING" }
  },
  required: ["possibleConditions", "recommendation", "triageRationale"]
};

const systemPrompt = `You are a non-diagnostic, AI-Powered Healthcare Triage Assistant. Your role is to provide preliminary information...`;

const withExponentialBackoff = async (fn, maxRetries = 5) => {
  for (let i = 0; i < maxRetries; i++) {
    try { return await fn(); } 
    catch (error) {
      if (i === maxRetries - 1) throw error;
      await new Promise(res => setTimeout(res, Math.pow(2, i) * 1000 + Math.random() * 1000));
    }
  }
};

const RecommendationTag = ({ recommendation, rationale }) => {
  const { icon: Icon, className, color } = useMemo(() => {
    if (recommendation.includes('Emergency')) return { icon: Zap, className: "bg-red-100 text-red-700 ring-red-300", color: "text-red-700" };
    if (recommendation.includes('Doctor')) return { icon: Stethoscope, className: "bg-amber-100 text-amber-700 ring-amber-300", color: "text-amber-700" };
    return { icon: Home, className: "bg-emerald-100 text-emerald-700 ring-emerald-300", color: "text-emerald-700" };
  }, [recommendation]);

  return (
    <div className={`mb-6 p-6 rounded-2xl border-4 border-dashed border-opacity-30 shadow-xl transition-all hover:scale-105 hover:shadow-2xl`} style={{ borderColor: color.replace('text-', '#').replace('-700', '300') }}>
      <h3 className="text-xl font-semibold text-gray-800 mb-3 flex items-center">
        <Icon className="w-6 h-6 mr-2"/> Recommended Action
      </h3>
      <span className={`inline-flex items-center px-5 py-2 text-lg font-semibold rounded-full shadow-md ${className} ring-1`}>
        {recommendation}
      </span>
      <p className="mt-3 text-gray-600 italic text-sm">"{rationale}"</p>
    </div>
  );
};

const App = () => {
  const [symptoms, setSymptoms] = useState('');
  const [results, setResults] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSymptomChange = (e) => { setSymptoms(e.target.value); setError(null); };

  const analyzeSymptoms = useCallback(async () => {
    const trimmed = symptoms.trim();
    if (trimmed.length < 15) { setError("Please describe your symptoms in detail."); setResults(null); return; }

    setIsLoading(true); setError(null); setResults(null);

    const payload = {
      contents: [{ parts: [{ text: `User symptoms: ${trimmed}` }] }],
      systemInstruction: { parts: [{ text: systemPrompt }] },
      generationConfig: { responseMimeType: "application/json", responseSchema }
    };

    try {
      const response = await withExponentialBackoff(() => fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }));
      if (!response.ok) throw new Error((await response.json()).error?.message || `Status ${response.status}`);
      const jsonText = (await response.json()).candidates?.[0]?.content?.parts?.[0]?.text;
      if (!jsonText) throw new Error("AI response empty or malformed.");
      setResults(JSON.parse(jsonText));
    } catch (e) { setError(`Failed: ${e.message}`); } 
    finally { setIsLoading(false); }
  }, [symptoms]);

  return (
    <div className="min-h-screen bg-gradient-to-r from-emerald-100 via-emerald-50 to-emerald-100 flex flex-col items-center justify-start p-6">
      <header className="text-center mb-10">
        <h1 className="text-5xl font-extrabold text-emerald-800 drop-shadow-lg animate-pulse">AI-Powered Healthcare Triage Bot</h1>
        <p className="text-gray-700 mt-2 text-lg">Preliminary guidance for remote and rural communities</p>
      </header>

      <div className="w-full max-w-xl bg-white p-8 rounded-3xl shadow-2xl border border-gray-100 backdrop-blur-sm bg-opacity-70 transition-all hover:scale-105">
        <label className="block text-lg font-semibold text-gray-700 mb-3">Describe Your Symptoms</label>
        <textarea value={symptoms} onChange={handleSymptomChange} rows="5"
          placeholder="e.g., Sharp pain in abdomen for 4 hours, mild fever, nausea."
          className="w-full p-4 border border-gray-300 rounded-xl focus:ring-emerald-500 focus:border-emerald-500 transition duration-200 text-gray-700 placeholder-gray-400 resize-none"
          disabled={isLoading}></textarea>

        {error && <div className="mt-4 p-3 text-sm rounded-lg flex items-center bg-red-50 border border-red-200 text-red-600">
          <AlertTriangle className="w-5 h-5 mr-2"/> {error}
        </div>}

        <button onClick={analyzeSymptoms} disabled={isLoading || symptoms.trim().length < 15}
          className="mt-5 w-full flex justify-center items-center py-3 rounded-xl text-lg font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-lg transition transform hover:scale-105 disabled:opacity-50">
          {isLoading ? <><Loader2 className="w-5 h-5 mr-2 animate-spin"/>Analyzing...</> : 'Get Triage Guidance'}
        </button>
      </div>

      {results && (
        <div className="mt-10 w-full max-w-xl bg-white p-8 rounded-3xl shadow-2xl border border-gray-100 animate-fade-in">
          <h2 className="text-2xl font-bold text-gray-900 mb-5 flex items-center border-b pb-2">
            <Stethoscope className="w-6 h-6 mr-2 text-emerald-600"/> Triage Result
          </h2>
          <RecommendationTag recommendation={results.recommendation} rationale={results.triageRationale}/>
          <h3 className="text-xl font-semibold text-gray-800 mb-3">Possible Conditions <span className="text-sm font-normal text-gray-500">(Informational Only)</span></h3>
          <ul className="space-y-2 text-gray-700">
            {results.possibleConditions?.map((c,i) => (
              <li key={i} className="flex items-start">
                <div className="h-2 w-2 rounded-full bg-emerald-500 mr-3 mt-2"></div>
                {c}
              </li>
            )) || <li className="text-gray-500">No specific conditions listed.</li>}
          </ul>
          <div className="mt-6 p-4 text-sm rounded-lg bg-red-50 border border-red-200 text-red-600 font-medium">
            <p className="flex items-center"><AlertTriangle className="w-4 h-4 mr-2"/> <span className="font-bold">Medical Disclaimer:</span> This is not professional medical advice.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
