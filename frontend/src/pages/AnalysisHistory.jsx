import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Microscope, RotateCcw, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CROP_OPTIONS } from '../data/mockData';
import AnalysisDetailModal from '../components/AnalysisDetailModal';

export default function AnalysisHistory() {
  const navigate = useNavigate();
  const { history, removeAnalysis, setSelectedReportId, showToast, t } = useApp();

  const [search, setSearch] = useState('');
  const [cropFilter, setCropFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [activeItem, setActiveItem] = useState(null);

  const hasActiveFilters =
    search.trim() !== '' || cropFilter !== 'All' || statusFilter !== 'All' || dateFilter !== '';

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return history.filter((item) => {
      const matchSearch =
        !query ||
        item.crop.toLowerCase().includes(query) ||
        item.disease.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query);
      const matchCrop = cropFilter === 'All' || item.crop === cropFilter;
      const matchStatus = statusFilter === 'All' || item.status === statusFilter;
      const matchDate = !dateFilter || item.date === dateFilter;
      return matchSearch && matchCrop && matchStatus && matchDate;
    });
  }, [history, search, cropFilter, statusFilter, dateFilter]);

  const clearFilters = () => {
    setSearch('');
    setCropFilter('All');
    setStatusFilter('All');
    setDateFilter('');
  };

  const handleGenerateReport = (item) => {
    setSelectedReportId(item.id);
    setActiveItem(null);
    navigate('/reports');
  };

  const handleDelete = async (id) => {
    try {
      await removeAnalysis(id);
      showToast('Analysis record deleted.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not delete record.', 'error');
    }
  };

  return (
    <section className="space-y-5 fade-in">
      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search crop, disease, or record ID..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <select
          aria-label="Filter by crop"
          value={cropFilter}
          onChange={(e) => setCropFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="All">All Crops</option>
          {CROP_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.value}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="All">All Statuses</option>
          <option value="Healthy">Healthy</option>
          <option value="Diseased">Diseased</option>
        </select>

        <input
          type="date"
          aria-label="Filter by analysis date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        )}
      </div>

      {/* History Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {history.length === 0 ? (
          <div className="py-16 px-4 text-center text-slate-400">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
              <Microscope className="w-7 h-7 text-slate-400" />
            </div>
            <p className="font-semibold text-slate-700">No analysis history yet</p>
            <p className="text-sm mt-1 max-w-sm mx-auto">
              Run your first plant disease detection and save it to keep track of crop health over
              time.
            </p>
            <button
              type="button"
              onClick={() => navigate('/disease-detection')}
              className="mt-4 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
            >
              {t('qa_analyze')}
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 px-4 text-center text-slate-400 text-sm space-y-3">
            <p>No matching analysis records found.</p>
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3.5 font-semibold">Image</th>
                  <th className="px-5 py-3.5 font-semibold">Crop Name</th>
                  <th className="px-5 py-3.5 font-semibold">Detected Disease</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold">Date</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition">
                    <td className="px-5 py-3">
                      <img
                        src={item.image}
                        alt={item.crop}
                        className="w-12 h-10 rounded-lg object-cover border border-slate-200"
                      />
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-800">{item.crop}</p>
                      <p className="text-[11px] text-slate-400">{item.part}</p>
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-slate-700">{item.disease}</p>
                      <p className="text-[11px] text-slate-400">
                        {item.confidence}% conf.{item.isMock ? ' • Sample' : ''}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          item.status === 'Healthy'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-500 text-xs whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setActiveItem(item)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs transition cursor-pointer whitespace-nowrap"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AnalysisDetailModal
        item={activeItem}
        onClose={() => setActiveItem(null)}
        onGenerateReport={handleGenerateReport}
        onDelete={handleDelete}
      />
    </section>
  );
}
