import React, { useState } from "react";
import "./App.css";

function App() {
  const [mode, setMode] = useState(""); // "file" or "url"
  const [videoFile, setVideoFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [summaryUrl, setSummaryUrl] = useState("");
  const [progress, setProgress] = useState("");
  const [progressValue, setProgressValue] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectionDone, setSelectionDone] = useState(false);

  const stageMap = {
    "Uploading...": 5,
    visual: 30,
    audio: 50,
    text: 70,
    fusion_scoring: 80,
    scene_fusion: 85,
    scene_scoring: 90,
    highlight_selection: 95,
    generating_summary: 98,
    complete: 100,
  };

  // Handle file input
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setVideoFile(file);
    setPreviewUrl(URL.createObjectURL(file)); // preview local
    setVideoUrl("");
    setSummaryUrl("");
    setProgress("");
    setProgressValue(0);
    setSelectionDone(true);
  };

  // Handle URL input
  const handleUrlChange = (e) => {
    const url = e.target.value.trim();
    setVideoUrl(url);
    setVideoFile(null);
    setSummaryUrl("");
    setProgress("");
    setProgressValue(0);
    // Only preview if direct video link
    if (url.match(/\.(mp4|webm|ogg)$/i)) {
      setPreviewUrl(url);
      setSelectionDone(true);
    } else {
      setPreviewUrl("");
      setSelectionDone(false);
    }
  };

  const generateVideoId = () =>
    `video_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  const handleUpload = async () => {
    if (!mode) {
      alert("Please select a mode first!");
      return;
    }

    const videoId = generateVideoId();
    const formData = new FormData();
    formData.append("video_id", videoId);

    if (mode === "file") {
      if (!videoFile) {
        alert("Please choose a video file.");
        return;
      }
      formData.append("file", videoFile);
    } else {
      if (!videoUrl.trim()) {
        alert("Please enter a valid video URL.");
        return;
      }
      formData.append("url", videoUrl.trim());
    }

    try {
      setLoading(true);
      setProgress("Uploading...");
      setProgressValue(5);

      const res = await fetch("http://localhost:5000/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (res.ok) {
        pollProgress(videoId);
      } else {
        alert(data.error || "Upload error.");
        setLoading(false);
      }
    } catch (err) {
      alert("Upload failed: " + err.message);
      setLoading(false);
    }
  };

  const pollProgress = (videoId) => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`http://localhost:5000/status/${videoId}`);
        const data = await res.json();

        if (data.progress && stageMap[data.progress]) {
          setProgress(data.progress);
          setProgressValue(stageMap[data.progress]);
        }

        if (data.status === "complete") {
          clearInterval(interval);
          setLoading(false);
          setProgress("Complete");
          setProgressValue(100);

          if (data.summary_path) {
            // Ensure valid encoded URL
            setSummaryUrl(data.summary_path);
          }
        } else if (data.status === "failed") {
          clearInterval(interval);
          setLoading(false);
          alert("Summarization failed: " + data.error);
        }
      } catch (err) {
        clearInterval(interval);
        setLoading(false);
        console.error("Polling error:", err);
      }
    }, 2000);
  };

  return (
    <div className="App">
      {/* Background */}
      <video autoPlay muted loop id="bg-video">
        <source src="background.mp4" type="video/mp4" />
      </video>

      <div className="overlay">
        <h1>🎬 Video Summarizer</h1>

        {!selectionDone && (
          <>
            <div className="choice-container">
              <div
                className={`choice-box ${mode === "file" ? "active" : ""}`}
                onClick={() => setMode("file")}
              >
                Upload from Device
              </div>
              <div
                className={`choice-box ${mode === "url" ? "active" : ""}`}
                onClick={() => setMode("url")}
              >
                Paste a URL
              </div>
            </div>

            {mode === "file" && (
              <label className="custom-upload">
                Choose a video file
                <input type="file" accept="video/*" onChange={handleFileChange} hidden />
              </label>
            )}

            {mode === "url" && (
              <input
                type="text"
                className="url-input"
                placeholder="Paste a direct mp4/webm/ogg URL"
                value={videoUrl}
                onChange={handleUrlChange}
              />
            )}
          </>
        )}

        {/* Preview before summarization */}
        {previewUrl && (
          <div className="preview-container">
            <video
              src={previewUrl}
              controls
              crossOrigin="anonymous"
              width="600"
              style={{ marginTop: "20px", border: "2px solid #000" }}
            />
          </div>
        )}

        {selectionDone && previewUrl && (
          <button
            className={`summarize-btn ${mode ? "active" : ""}`}
            onClick={handleUpload}
            disabled={loading}
            style={{ marginTop: "20px" }}
          >
            {loading ? "Summarizing..." : "Summarize"}
          </button>
        )}

        {progress && (
          <div className="progress-container">
            <p>
              <strong>Status:</strong> {progress}
            </p>
            <div className="progress-bar">
              <div
                className="progress-bar-fill"
                style={{ width: `${progressValue}%` }}
              ></div>
            </div>
          </div>
        )}

        {/* Show summary video after completion */}
        {summaryUrl && (
          <div style={{ marginTop: 30 }}>
            <h2>Video Summary</h2>
            <video
              src={summaryUrl}
              controls
              crossOrigin="anonymous"
              width="600"
              style={{ border: "2px solid #000" }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
