import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { rfpApi, ApiClientError } from "../api/client";

interface Proposal {
  id: string;
  vendorId: string;
  vendorName: string;
  extractedData: {
    items?: Array<{
      name: string;
      unitPrice: number;
      totalPrice: number;
      specifications?: string;
    }>;
    totalPrice?: number;
    currency?: string;
    deliveryTimeline?: string;
    paymentTerms?: string;
    warrantyOffered?: string;
    additionalConditions?: string;
  };
  completenessScore: number;
  aiSummary: string;
  receivedAt: string;
}

interface Comparison {
  rfpId: string;
  proposals: Proposal[];
  analysis: {
    priceComparison: Array<{
      vendorId: string;
      vendorName: string;
      totalPrice: number;
      priceRank: number;
    }>;
    deliveryComparison: Array<{
      vendorId: string;
      vendorName: string;
      deliveryDays: number;
      deliveryRank: number;
    }>;
    completenessComparison: Array<{
      vendorId: string;
      vendorName: string;
      score: number;
      missingItems: string[];
    }>;
  };
  recommendation: {
    recommendedVendorId: string;
    reasoning: string;
    alternativeOptions: string;
  };
  generatedAt: string;
}

export default function ComparisonView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(
    null
  );

  useEffect(() => {
    if (id) loadComparison();
  }, [id]);

  const loadComparison = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await rfpApi.getComparison(id!);
      setComparison(data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to load comparison");
      }
    } finally {
      setLoading(false);
    }
  };

  const getRecommendedVendor = () => {
    if (!comparison) return null;
    return comparison.proposals.find(
      (p) => p.vendorId === comparison.recommendation.recommendedVendorId
    );
  };

  const getRankColor = (rank: number) => {
    if (rank === 1) return "bg-green-500 text-white";
    if (rank === 2) return "bg-blue-500 text-white";
    return "bg-gray-400 text-white";
  };

  if (loading)
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-800 mb-4" />
        <p className="text-gray-600">Analyzing proposals...</p>
      </div>
    );

  if (error || !comparison)
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 flex flex-col gap-3 items-start">
          <h2 className="text-lg font-semibold text-red-800">Error</h2>
          <p className="text-sm text-red-700">{error || "Comparison not available"}</p>
          <button
            onClick={() => navigate(`/rfps/${id}`)}
            className="px-4 py-2 bg-red-100 text-red-700 rounded hover:bg-red-200 transition"
          >
            Back to RFP
          </button>
        </div>
      </div>
    );

  const recommendedVendor = getRecommendedVendor();

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Proposal Comparison</h1>
        <Link
          to={`/rfps/${id}`}
          className="px-4 py-2 bg-gray-100 text-gray-800 rounded hover:bg-gray-200 transition"
        >
          Back to RFP Details
        </Link>
      </div>

      {/* Recommendation Card */}
      {recommendedVendor && (
        <div className="border-l-4 border-green-500 bg-green-50 p-4 rounded mb-8">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            Recommended Vendor: {recommendedVendor.vendorName}
          </h2>
          <p className="mt-2">{comparison.recommendation.reasoning}</p>
          {comparison.recommendation.alternativeOptions && (
            <p className="mt-2 text-gray-600">
              <strong>Alternative:</strong> {comparison.recommendation.alternativeOptions}
            </p>
          )}
        </div>
      )}

      {/* Comparison Tables */}
      <div className="space-y-8">
        {/* Price Comparison */}
        <div>
          <h3 className="text-lg font-semibold mb-2">Price Comparison</h3>
          <table className="min-w-full border rounded-lg overflow-hidden">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Rank</th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Vendor</th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Total Price</th>
              </tr>
            </thead>
            <tbody>
              {comparison.analysis.priceComparison.map((item) => (
                <tr
                  key={item.vendorId}
                  className={`hover:bg-gray-50 transition ${
                    item.vendorId === comparison.recommendation.recommendedVendorId
                      ? "bg-green-50"
                      : ""
                  }`}
                >
                  <td className="px-4 py-2">
                    <span className={`px-2 py-1 rounded ${getRankColor(item.priceRank)}`}>
                      #{item.priceRank}
                    </span>
                  </td>
                  <td className="px-4 py-2">{item.vendorName}</td>
                  <td className="px-4 py-2">${item.totalPrice.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Delivery Comparison */}
        <div>
          <h3 className="text-lg font-semibold mb-2">Delivery Timeline Comparison</h3>
          <table className="min-w-full border rounded-lg overflow-hidden">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Rank</th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Vendor</th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Delivery Days</th>
              </tr>
            </thead>
            <tbody>
              {comparison.analysis.deliveryComparison.map((item) => (
                <tr
                  key={item.vendorId}
                  className={`hover:bg-gray-50 transition ${
                    item.vendorId === comparison.recommendation.recommendedVendorId
                      ? "bg-green-50"
                      : ""
                  }`}
                >
                  <td className="px-4 py-2">
                    <span className={`px-2 py-1 rounded ${getRankColor(item.deliveryRank)}`}>
                      #{item.deliveryRank}
                    </span>
                  </td>
                  <td className="px-4 py-2">{item.vendorName}</td>
                  <td className="px-4 py-2">{item.deliveryDays} days</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Completeness Comparison */}
        <div>
          <h3 className="text-lg font-semibold mb-2">Completeness Score Comparison</h3>
          <table className="min-w-full border rounded-lg overflow-hidden">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Vendor</th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Score</th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Missing Items</th>
              </tr>
            </thead>
            <tbody>
              {comparison.analysis.completenessComparison.map((item) => (
                <tr
                  key={item.vendorId}
                  className={`hover:bg-gray-50 transition ${
                    item.vendorId === comparison.recommendation.recommendedVendorId
                      ? "bg-green-50"
                      : ""
                  }`}
                >
                  <td className="px-4 py-2">{item.vendorName}</td>
                  <td className="px-4 py-2">
                    <div className="relative bg-gray-200 h-4 rounded overflow-hidden">
                      <div
                        className="absolute top-0 left-0 h-4 rounded"
                        style={{
                          width: `${item.score}%`,
                          backgroundColor: item.score >= 80 ? "#10b981" : item.score >= 60 ? "#fbbf24" : "#ef4444",
                        }}
                      ></div>
                    </div>
                    <span className="text-xs text-gray-700">{item.score}%</span>
                  </td>
                  <td className="px-4 py-2">
                    {item.missingItems.length > 0 ? item.missingItems.join(", ") : "None"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Proposal Summaries */}
      <div className="mt-12">
        <h2 className="text-xl font-semibold mb-4">Detailed Proposal Summaries</h2>
        <div className="grid md:grid-cols-2 gap-6">
          {comparison.proposals.map((proposal) => (
            <div
              key={proposal.id}
              className={`border rounded-lg p-4 shadow hover:shadow-lg transition ${
                proposal.vendorId === comparison.recommendation.recommendedVendorId
                  ? "border-green-500"
                  : ""
              }`}
            >
              <div className="flex justify-between items-center mb-2">
                <h3 className="font-semibold">{proposal.vendorName}</h3>
                {proposal.vendorId === comparison.recommendation.recommendedVendorId && (
                  <span className="px-2 py-1 text-xs bg-green-500 text-white rounded">Recommended</span>
                )}
              </div>
              <p className="text-gray-700 mb-2">{proposal.aiSummary}</p>
              <button
                onClick={() => setSelectedProposal(proposal)}
                className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 transition text-sm"
              >
                View Full Details
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Proposal Detail Modal */}
      {selectedProposal && (
        <div
          className="fixed inset-0 bg-black/40 flex justify-center items-start overflow-y-auto p-4 z-50"
          onClick={() => setSelectedProposal(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl w-full max-w-3xl mt-16 p-6 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedProposal(null)}
              className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 text-2xl font-bold"
            >
              ×
            </button>
            <h2 className="text-2xl font-bold mb-4">{selectedProposal.vendorName}</h2>

            {selectedProposal.extractedData.items?.length && (
              <div className="overflow-x-auto mb-4">
                <table className="min-w-full border rounded-lg">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-4 py-2 text-left text-sm font-medium">Item</th>
                      <th className="px-4 py-2 text-left text-sm font-medium">Unit Price</th>
                      <th className="px-4 py-2 text-left text-sm font-medium">Total Price</th>
                      <th className="px-4 py-2 text-left text-sm font-medium">Specifications</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedProposal.extractedData.items.map((item, idx) => (
                      <tr key={idx} className="border-b last:border-none">
                        <td className="px-4 py-2">{item.name}</td>
                        <td className="px-4 py-2">${item.unitPrice.toLocaleString()}</td>
                        <td className="px-4 py-2">${item.totalPrice.toLocaleString()}</td>
                        <td className="px-4 py-2">{item.specifications || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Other Details */}
            <div className="grid md:grid-cols-2 gap-4 mb-4 text-gray-700">
              {selectedProposal.extractedData.totalPrice && (
                <div>
                  <strong>Total Price:</strong>{" "}
                  {selectedProposal.extractedData.currency || "$"}{" "}
                  {selectedProposal.extractedData.totalPrice.toLocaleString()}
                </div>
              )}
              {selectedProposal.extractedData.deliveryTimeline && (
                <div>
                  <strong>Delivery Timeline:</strong>{" "}
                  {selectedProposal.extractedData.deliveryTimeline}
                </div>
              )}
              {selectedProposal.extractedData.paymentTerms && (
                <div>
                  <strong>Payment Terms:</strong> {selectedProposal.extractedData.paymentTerms}
                </div>
              )}
              {selectedProposal.extractedData.warrantyOffered && (
                <div>
                  <strong>Warranty:</strong> {selectedProposal.extractedData.warrantyOffered}
                </div>
              )}
            </div>

            {selectedProposal.extractedData.additionalConditions && (
              <div className="mb-4">
                <strong>Additional Conditions:</strong>{" "}
                {selectedProposal.extractedData.additionalConditions}
              </div>
            )}

            <div>
              <strong>AI Summary:</strong> {selectedProposal.aiSummary}
            </div>

            <div className="mt-4">
              <strong>Completeness Score:</strong> {selectedProposal.completenessScore}%
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
