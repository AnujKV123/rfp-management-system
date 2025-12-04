import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { rfpApi, ApiClientError } from '../api/client';
import { ArrowLeft, FileText, AlertCircle, CheckCircle2 } from 'lucide-react';

// Updated interface to match the response structure where 'proposals' is an object
// containing the 'proposals' array.
interface RFP {
  id: string;
  description: string;
  structuredData: {
    items?: Array<{
      name: string;
      quantity: number;
      specifications: string;
    }>;
    budget?: number;
    currency?: string;
    deliveryTimeline?: string;
    paymentTerms?: string;
    warrantyRequirements?: string;
    additionalTerms?: string;
  };
  status: 'draft' | 'sent' | 'closed';
  createdAt: string;
  sentAt?: string;
  vendors?: Array<{
    id: string;
    name: string;
    email: string;
  }>;
  proposals?: { // Changed to an object that holds the array
    proposals: Array<{
      id: string;
      vendorId: string;
      vendorName: string;
      processingStatus: 'pending' | 'processed' | 'failed';
      receivedAt: string;
      completenessScore?: number;
    }>;
    total: number;
    page: number;
    limit: number;
  };
}

// Interface for the simplified proposal used in rendering
interface Proposal {
    id: string;
    vendorId: string;
    vendorName: string;
    processingStatus: 'pending' | 'processed' | 'failed';
    receivedAt: string;
    completenessScore?: number;
}


export default function RFPDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // Update state to store the full RFP response data
  const [rfp, setRfp] = useState<RFP | null>(null);
  // State to store the flattened array of proposals for easier rendering/checking
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) loadRfp();
  }, [id]);

  const loadRfp = async () => {
    try {
      setLoading(true);
      setError(null);
      const data: RFP = await rfpApi.getById(id!);
      
      // Extract the array of proposals from the nested structure
      const receivedProposals = data.proposals?.proposals || [];
      
      setRfp(data);
      setProposals(receivedProposals); // Store the extracted array
    } catch (err) {
      if (err instanceof ApiClientError) setError(err.message);
      else setError('Failed to load RFP details');
    } finally {
      setLoading(false);
    }
  };

  const statusColors: any = {
    draft: 'bg-yellow-100 text-yellow-800',
    sent: 'bg-blue-100 text-blue-800',
    closed: 'bg-green-100 text-green-800',
  };

  const proposalStatusColors: any = {
    processed: 'text-green-600',
    pending: 'text-yellow-600',
    failed: 'text-red-600',
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-gray-600">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-800 mb-4" />
        <p>Loading RFP details...</p>
      </div>
    );
  }

  if (error || !rfp) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 flex items-start gap-3">
          <AlertCircle className="w-6 h-6 text-red-600" />
          <div>
            <h2 className="text-lg font-semibold text-red-800">Error</h2>
            <p className="text-sm text-red-700 mt-1">{error || 'RFP not found'}</p>
            <button
              onClick={() => navigate('/')}
              className="btn-secondary mt-4 inline-flex"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Use the new 'proposals' state array to check if proposals exist
  const hasProposals = proposals.length > 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </button>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
              <FileText className="w-6 h-6 text-primary-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">RFP Details</h1>
              <p className="text-sm text-gray-500 mt-1">View all extracted and submitted information</p>
            </div>
          </div>

          {/* The Link now correctly uses the 'hasProposals' state */}
          {hasProposals && (
            <div className="mt-4">
              <Link
                to={`/rfps/${rfp.id}/comparison`}
                className="btn-primary"
              >
                View Comparison
              </Link>
            </div>
          )}
        </div>

        {/* RFP Info */}
        <div className="card space-y-4">
          <div className="flex justify-between">
            <span className="text-sm font-medium text-gray-500">Status</span>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusColors[rfp.status]}`}>
              {rfp.status}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-sm font-medium text-gray-500">Created</span>
            <span className="text-gray-900">{new Date(rfp.createdAt).toLocaleString()}</span>
          </div>

          {rfp.sentAt && (
            <div className="flex justify-between">
              <span className="text-sm font-medium text-gray-500">Sent</span>
              <span className="text-gray-900">{new Date(rfp.sentAt).toLocaleString()}</span>
            </div>
          )}
        </div>

        {/* Original Description */}
        <div className="card mt-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-3">Original Description</h2>
          <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
            {rfp.description}
          </p>
        </div>

        {/* Structured Data */}
        <div className="card mt-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Structured Data</h2>

          {/* Items */}
          {rfp.structuredData.items?.length ? (
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Items</h3>

              <div className="overflow-x-auto">
                <table className="w-full border rounded-lg">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Name
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Quantity
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Specifications
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {rfp.structuredData.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-3 text-gray-900">{item.name}</td>
                        <td className="px-4 py-3 text-gray-900">{item.quantity}</td>
                        <td className="px-4 py-3 text-gray-600">{item.specifications}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* Grid Values */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {rfp.structuredData.budget && (
              <div className="card p-4">
                <h4 className="text-sm font-medium text-gray-500 mb-1">Budget</h4>
                <p className="text-2xl font-bold text-gray-900">
                  {rfp.structuredData.currency || '$'} {rfp.structuredData.budget.toLocaleString()}
                </p>
              </div>
            )}

            {rfp.structuredData.deliveryTimeline && (
              <div className="card p-4">
                <h4 className="text-sm font-medium text-gray-500 mb-1">Delivery Timeline</h4>
                <p className="text-lg text-gray-900">{rfp.structuredData.deliveryTimeline}</p>
              </div>
            )}

            {rfp.structuredData.paymentTerms && (
              <div className="card p-4">
                <h4 className="text-sm font-medium text-gray-500 mb-1">Payment Terms</h4>
                <p className="text-lg text-gray-900">{rfp.structuredData.paymentTerms}</p>
              </div>
            )}

            {rfp.structuredData.warrantyRequirements && (
              <div className="card p-4">
                <h4 className="text-sm font-medium text-gray-500 mb-1">Warranty Requirements</h4>
                <p className="text-lg text-gray-900">{rfp.structuredData.warrantyRequirements}</p>
              </div>
            )}
          </div>

          {rfp.structuredData.additionalTerms && (
            <div className="card p-4">
              <h4 className="text-sm font-medium text-gray-500 mb-2">Additional Terms</h4>
              <p className="text-gray-900">{rfp.structuredData.additionalTerms}</p>
            </div>
          )}
        </div>

        {/* Proposals */}
        {hasProposals && (
          <div className="card mt-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Proposals Received</h2>

            <div className="space-y-4">
              {/* Use the flattened 'proposals' state array for mapping */}
              {proposals.map((p) => (
                <div
                  key={p.id}
                  className="border border-gray-200 p-4 rounded-lg flex justify-between items-center hover:bg-gray-50 transition"
                >
                  <div>
                    <p className="font-medium text-gray-900">{p.vendorName}</p>
                    <p className="text-sm text-gray-500">
                      Received: {new Date(p.receivedAt).toLocaleString()}
                    </p>
                  </div>
                  <span className={`font-medium ${proposalStatusColors[p.processingStatus]}`}>
                    {p.processingStatus}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}