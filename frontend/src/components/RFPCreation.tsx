import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { rfpApi, vendorApi, ApiClientError } from '../api/client';
import { FileText, Send, Save, ArrowLeft, Users, AlertCircle, CheckCircle2 } from 'lucide-react';

interface Vendor {
  id: string;
  name: string;
  email: string;
}

interface StructuredData {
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
}

export default function RFPCreation() {
  const navigate = useNavigate();
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rfp, setRfp] = useState<any | null>(null);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [selectedVendors, setSelectedVendors] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    loadVendors();
  }, []);

  const loadVendors = async () => {
    try {
      const data = await vendorApi.list();
      setVendors(data.vendors);
    } catch (err) {
      console.error('Failed to load vendors:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Please enter a description');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const createdRfp = await rfpApi.create(description);
      setRfp(createdRfp);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Failed to create RFP');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVendorToggle = (vendorId: string) => {
    const newSelected = new Set(selectedVendors);
    if (newSelected.has(vendorId)) {
      newSelected.delete(vendorId);
    } else {
      newSelected.add(vendorId);
    }
    setSelectedVendors(newSelected);
  };

  const handleSendRfp = async () => {
    if (selectedVendors.size === 0) {
      setSendError('Please select at least one vendor');
      return;
    }

    try {
      setSending(true);
      setSendError(null);
      await rfpApi.sendToVendors(rfp.id, Array.from(selectedVendors));
      navigate(`/rfps/${rfp.id}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setSendError(err.message);
      } else {
        setSendError('Failed to send RFP');
      }
    } finally {
      setSending(false);
    }
  };

  const renderStructuredData = (data: StructuredData) => {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-green-600 bg-green-50 p-4 rounded-lg border border-green-200">
          <CheckCircle2 className="w-5 h-5" />
          <span className="font-medium">RFP successfully parsed and structured</span>
        </div>

        {data.items && data.items.length > 0 && (
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Items</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quantity</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Specifications</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {data.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-3 text-sm text-gray-900">{item.name}</td>
                      <td className="px-4 py-3 text-sm text-gray-900">{item.quantity}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{item.specifications}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {data.budget && (
            <div className="card">
              <h4 className="text-sm font-medium text-gray-500 mb-2">Budget</h4>
              <p className="text-2xl font-bold text-gray-900">
                {data.currency || '$'} {data.budget.toLocaleString()}
              </p>
            </div>
          )}

          {data.deliveryTimeline && (
            <div className="card">
              <h4 className="text-sm font-medium text-gray-500 mb-2">Delivery Timeline</h4>
              <p className="text-lg text-gray-900">{data.deliveryTimeline}</p>
            </div>
          )}

          {data.paymentTerms && (
            <div className="card">
              <h4 className="text-sm font-medium text-gray-500 mb-2">Payment Terms</h4>
              <p className="text-lg text-gray-900">{data.paymentTerms}</p>
            </div>
          )}

          {data.warrantyRequirements && (
            <div className="card">
              <h4 className="text-sm font-medium text-gray-500 mb-2">Warranty Requirements</h4>
              <p className="text-lg text-gray-900">{data.warrantyRequirements}</p>
            </div>
          )}
        </div>

        {data.additionalTerms && (
          <div className="card">
            <h4 className="text-sm font-medium text-gray-500 mb-2">Additional Terms</h4>
            <p className="text-gray-900">{data.additionalTerms}</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
              <h1 className="text-3xl font-bold text-gray-900">Create New RFP</h1>
              <p className="text-sm text-gray-500 mt-1">
                Describe your procurement needs in natural language
              </p>
            </div>
          </div>
        </div>

        {!rfp ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="card">
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                Procurement Description
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Example: We need 50 laptops with 16GB RAM and 512GB SSD, budget is $50,000, delivery needed within 30 days, payment terms net 30, 1-year warranty required."
                rows={8}
                disabled={loading}
                className="input-field resize-none"
              />
              <p className="mt-2 text-sm text-gray-500">
                Our AI will extract structured data from your description including items, budget, timeline, and terms.
              </p>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="btn-secondary"
                disabled={loading}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary flex items-center gap-2" disabled={loading}>
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Processing...
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    Parse RFP
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-8">
            {renderStructuredData(rfp.structuredData)}

            <div className="card">
              <div className="flex items-center gap-2 mb-4">
                <Users className="w-5 h-5 text-gray-700" />
                <h3 className="text-lg font-semibold text-gray-900">Select Vendors</h3>
              </div>
              
              {vendors.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 mb-4">No vendors available. Please add vendors first.</p>
                  <button
                    onClick={() => navigate('/vendors')}
                    className="btn-secondary"
                  >
                    Manage Vendors
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {vendors.map((vendor) => (
                    <label
                      key={vendor.id}
                      className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={selectedVendors.has(vendor.id)}
                        onChange={() => handleVendorToggle(vendor.id)}
                        disabled={sending}
                        className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                      />
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{vendor.name}</p>
                        <p className="text-sm text-gray-500">{vendor.email}</p>
                      </div>
                    </label>
                  ))}
                  <p className="text-sm text-gray-500 mt-4">
                    {selectedVendors.size} vendor{selectedVendors.size !== 1 ? 's' : ''} selected
                  </p>
                </div>
              )}
            </div>

            {sendError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-800">{sendError}</p>
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                onClick={() => navigate('/')}
                className="btn-secondary flex items-center gap-2"
                disabled={sending}
              >
                <Save className="w-4 h-4" />
                Save as Draft
              </button>
              <button
                onClick={handleSendRfp}
                className="btn-primary flex items-center gap-2"
                disabled={sending || vendors.length === 0}
              >
                {sending ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Send RFP
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
