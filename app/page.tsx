"use client";
import { useState, useEffect } from "react";
import { ethers } from "ethers";

declare global {
  interface Window {
    ethereum?: any;
  }
}

const CONTRACT_ADDRESS = "0xf01D6dF20833c83e530E6F9Cd6d14c4b968b3908";
const SEPOLIA_CHAIN_ID = "0xaa36a7"; // Hex code for 11155111

const ABI = [
  {
    "inputs": [],
    "name": "getCandidates",
    "outputs": [
      {
        "components": [
          { "internalType": "string", "name": "name", "type": "string" },
          { "internalType": "uint256", "name": "voteCount", "type": "uint256" }
        ],
        "internalType": "struct Voting.Candidate[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "uint256", "name": "_candidateIndex", "type": "uint256" }],
    "name": "vote",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
];

export default function Home() {
  const [account, setAccount] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [status, setStatus] = useState("");
  const [debugMsg, setDebugMsg] = useState("");

  const checkConnection = async () => {
    if (typeof window.ethereum === "undefined") return;

    const provider = new ethers.BrowserProvider(window.ethereum);
    const network = await provider.getNetwork();

    // 1. Check Network
    if (network.chainId.toString() !== "11155111") {
      setDebugMsg(`⚠️ Wrong Network! You are on Chain ID ${network.chainId}. Switching to Sepolia...`);
      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: SEPOLIA_CHAIN_ID }],
        });
      } catch (error: any) {
        // This error code indicates that the chain has not been added to MetaMask.
        if (error.code === 4902) {
          setDebugMsg("⚠️ Sepolia not found in your wallet. Please add it.");
        }
        return;
      }
    }

    // 2. Check if Contract Exists
    const code = await provider.getCode(CONTRACT_ADDRESS);
    if (code === "0x") {
      setDebugMsg("🚨 CRITICAL ERROR: No Contract found at this address on Sepolia! Did you deploy to 'Remix VM' instead?");
      return;
    }

    setDebugMsg("✅ Connected to Sepolia & Contract found.");
    fetchCandidates(provider);
  };

  const connectWallet = async () => {
    if (typeof window.ethereum !== "undefined") {
      try {
        const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
        setAccount(accounts[0]);
        checkConnection();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const fetchCandidates = async (provider?: any) => {
    if (!provider) provider = new ethers.BrowserProvider(window.ethereum);
    const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);
    try {
      const data = await contract.getCandidates();
      setCandidates(data);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };

  const vote = async (index: number) => {
    if (!account) return alert("Please connect wallet first");
    try {
      setStatus("Voting...");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
      const tx = await contract.vote(index);
      await tx.wait();
      setStatus("Vote Cast! Refreshing...");
      fetchCandidates();
    } catch (err: any) {
      if (err.reason && err.reason.includes("already voted")) {
        setStatus("Error: You have already voted.");
      } else {
        setStatus("Error: Transaction failed.");
      }
    }
  };

  useEffect(() => {
    checkConnection();
  }, []);

  return (
    <div style={{ padding: "50px", fontFamily: "sans-serif", textAlign: "center" }}>
      <h1>🗳️ Decentralized Voting</h1>

      <div style={{ padding: "10px", background: "#f0f0f0", marginBottom: "20px", color: "#333" }}>
        <strong>Debug Status:</strong> {debugMsg || "Initializing..."}
      </div>

      {!account ? (
        <button onClick={connectWallet} style={{ padding: "10px 20px", fontSize: "16px" }}>
          Connect Wallet
        </button>
      ) : (
        <p>Connected: {account.slice(0, 6)}...{account.slice(-4)}</p>
      )}

      <div style={{ marginTop: "30px" }}>
        {candidates.map((candidate, index) => (
          <div key={index} style={{ border: "1px solid #ddd", margin: "10px auto", padding: "10px", width: "300px", borderRadius: "8px" }}>
            <h3>{candidate.name}</h3>
            <p>Votes: {candidate.voteCount.toString()}</p>
            <button
              onClick={() => vote(index)}
              style={{ backgroundColor: "#0070f3", color: "white", padding: "8px 16px", border: "none", borderRadius: "4px", cursor: "pointer" }}
            >
              Vote for {candidate.name}
            </button>
          </div>
        ))}
      </div>
      <p style={{ marginTop: "20px", color: "red" }}>{status}</p>
    </div>
  );
}