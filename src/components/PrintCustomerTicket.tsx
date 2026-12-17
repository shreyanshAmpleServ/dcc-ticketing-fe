import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import moment from 'moment';
import { ticketsCustomerFn } from 'services/Ticket';
import { X, Download, FileText, User } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supportLevelOptions } from 'pages/Ticket/ManageTickets';
import Loader from './Loader';

interface Props {
  customerFilter?: any;
  showPrintModal: boolean;
  onClose: () => void;
  dateRange?: any;
  statusFilter?: string;
  isReOpened?: string;
  agentFilter?: any;
}

const TicketPrintTable = ({
  customerFilter,
  showPrintModal,
  onClose,
  dateRange,
  statusFilter,
  isReOpened,
  agentFilter
}: Props) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const { data: ticketsData, isLoading } = useQuery({
    queryKey: ['ticket-pdf', customerFilter, isReOpened, statusFilter, agentFilter, dateRange],
    queryFn: () =>
      ticketsCustomerFn({
        page: 1,
        limit: 100000,
        reopen_count: isReOpened,
        assigned_agent_id: agentFilter,
        status: statusFilter !== 'all' && statusFilter !== 'ReOpened' ? statusFilter : '',
        customer_id: customerFilter ? Number(customerFilter?.value) : undefined,
        start_date: dateRange[0] ? dateRange[0].startOf('day').toISOString() : undefined,
        end_date: dateRange[1] ? dateRange[1].endOf('day').toISOString() : undefined
      }),
    enabled: Boolean(showPrintModal)
  });

  const tickets = ticketsData?.data || [];
  const handleDownloadPDF = () => {
    try {
      setIsGenerating(true);

      const pdf = new jsPDF('landscape', 'mm', 'a4');

      // ===== HEADER =====
      pdf.setFontSize(16);
      pdf.text('Ticket Report', 14, 15);

      pdf.setFontSize(10);
      pdf.text(`Customer: ${customerFilter?.label}`, 14, 22);
      pdf.text(`Generated: ${moment().format('DD MMM YYYY, h:mm A')}`, 14, 28);

      // ===== TABLE DATA =====
      const tableBody = tickets.map((t: any) => [
        t.ticket_number,
        t.subject,
        t.customer_name || '-',
        t.status,
        t.sla_priority?.priority || 'N/A',
        supportLevelOptions.find(o => o.id == t.support_level_id)?.lavel_name || 'N/A',
        moment(t.created_at).calendar(null, {
          sameDay: '[Today] h:mm A',
          lastDay: '[Yesterday] h:mm A',
          lastWeek: 'D MMM YYYY',
          sameElse: 'D MMM YYYY'
        }),
        moment(t.updated_at).calendar(null, {
          sameDay: '[Today] h:mm A',
          lastDay: '[Yesterday] h:mm A',
          lastWeek: 'D MMM YYYY',
          sameElse: 'D MMM YYYY'
        })
      ]);

      autoTable(pdf, {
        startY: 35,
        head: [['Ticket #', 'Subject', 'Customer', 'Status', 'Priority', 'Support Level', 'Created', 'Updated']],
        body: tableBody,
        theme: 'grid',
        styles: {
          fontSize: 9,
          cellPadding: 3,
          overflow: 'linebreak'
        },
        headStyles: {
          fillColor: [59, 130, 246], // blue
          textColor: 255,
          fontStyle: 'bold'
        },
        alternateRowStyles: {
          fillColor: [245, 247, 250]
        },
        margin: { left: 10, right: 10, bottom: 15 },
        didDrawPage: _ => {
          // Footer
          const pageCount = pdf.getNumberOfPages();
          pdf.setFontSize(9);
          pdf.text(
            `Page ${pdf.getCurrentPageInfo().pageNumber} of ${pageCount}`,
            pdf.internal.pageSize.getWidth() - 30,
            pdf.internal.pageSize.getHeight() - 8
          );
        }
      });

      pdf.save(
        `Ticket_Report_${customerFilter?.label?.replace(/[^a-z0-9]/gi, '_')}_${moment().format('YYYY-MM-DD')}.pdf`
      );
    } finally {
      setIsGenerating(false);
    }
  };
  //   const handleDownloadPDF = async () => {
  //     if (!printRef.current) return;

  //     try {
  //       setIsGenerating(true);

  //       // Let layout settle
  //       await new Promise(res => setTimeout(res, 150));

  //       const canvas = await html2canvas(printRef.current, {
  //         scale: 2,
  //         useCORS: true,
  //         backgroundColor: '#ffffff'
  //       });

  //       const pdf = new jsPDF('landscape', 'mm', 'a4');

  //       const pageWidth = pdf.internal.pageSize.getWidth();
  //       const pageHeight = pdf.internal.pageSize.getHeight();

  //       // ✅ MARGINS (mm)
  //       const marginTop = 10;
  //       const marginBottom = 15;
  //       const marginLeft = 10;

  //       const usableWidth = pageWidth - marginLeft * 2;
  //       const usableHeight = pageHeight - marginTop - marginBottom;

  //       // Canvas → mm conversion
  //       const pxPerMm = canvas.width / usableWidth;
  //       const pageHeightPx = usableHeight * pxPerMm;

  //       let currentY = 0;
  //       let pageIndex = 0;

  //       while (currentY < canvas.height) {
  //         const pageCanvas = document.createElement('canvas');
  //         pageCanvas.width = canvas.width;
  //         pageCanvas.height = Math.min(pageHeightPx, canvas.height - currentY);

  //         const ctx = pageCanvas.getContext('2d');
  //         if (!ctx) break;

  //         ctx.drawImage(canvas, 0, currentY, canvas.width, pageCanvas.height, 0, 0, canvas.width, pageCanvas.height);

  //         const imgData = pageCanvas.toDataURL('image/png');

  //         if (pageIndex > 0) pdf.addPage();

  //         const imgHeightMm = pageCanvas.height / pxPerMm;

  //         pdf.addImage(imgData, 'PNG', marginLeft, marginTop, usableWidth, imgHeightMm);

  //         currentY += pageCanvas.height;
  //         pageIndex++;
  //       }

  //       pdf.save(
  //         `Ticket_Report_${customerFilter?.label?.replace(/[^a-z0-9]/gi, '_')}_${moment().format('YYYY-MM-DD')}.pdf`
  //       );
  //     } catch (err) {
  //       console.error(err);
  //       alert('Failed to generate PDF');
  //     } finally {
  //       setIsGenerating(false);
  //     }
  //   };

  if (!showPrintModal) return null;

  return (
    <div className="fixed inset-0 !mt-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-2 sm:p-4">
      <div className="bg-white w-full lg:w-[90%] max-w-7xl h-[94vh] sm:h-[90vh] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* ================= HEADER ================= */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4 border-b bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <FileText size={20} className="shrink-0 sm:w-[22px] sm:h-[22px]" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-semibold truncate">Ticket Report Preview</h2>
              <p className="text-xs sm:text-sm text-blue-100 flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="inline-flex items-center gap-1 truncate max-w-[180px] sm:max-w-xs">
                  <User size={13} className="shrink-0" />
                  <span className="truncate">{customerFilter?.label || 'All Customers'}</span>
                </span>
                {!isLoading && (
                  <span className="px-2 py-0.5 bg-white/20 rounded-full text-xs whitespace-nowrap">
                    {tickets.length} tickets
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleDownloadPDF}
              disabled={isLoading || isGenerating || tickets.length === 0}
              className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium bg-white text-blue-700 rounded-lg hover:bg-blue-50 disabled:opacity-50 whitespace-nowrap shadow-sm transition-colors"
            >
              <Download size={15} className="shrink-0 sm:w-4 sm:h-4" />
              <span>{isGenerating ? 'Generating…' : 'Download PDF'}</span>
            </button>

            <button
              onClick={onClose}
              aria-label="Close preview"
              className="p-1.5 sm:p-2 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* ================= PREVIEW ================= */}
        <div className="flex-1 overflow-auto p-2 sm:p-4 md:p-6 bg-gray-100">
          {isLoading ? (
            <Loader
              variant="orbital"
              size="md"
              text="Preparing ticket preview..."
              minHeight="h-full min-h-[260px]"
            />
          ) : tickets.length === 0 ? (
            <div className="text-center text-gray-500 mt-20">No tickets found</div>
          ) : (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              {/* pdf-safe removes shadows/filters */}
              <div ref={printRef} className="pdf-safe">
                <PrintTableContent tickets={tickets} customerName={customerFilter?.label} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TicketPrintTable;

// /* ===================== TABLE CONTENT ===================== */

const PrintTableContent = ({ tickets, customerName }: { tickets: any[]; customerName?: string }) => {
  const getStatusStyle = (status: string) => {
    const statusLower = status?.toLowerCase() || '';
    if (statusLower.includes('open') || statusLower.includes('new'))
      return 'bg-blue-50 text-blue-700 border-blue-200';
    if (statusLower.includes('progress') || statusLower.includes('pending') || statusLower.includes('waiting'))
      return 'bg-amber-50 text-amber-700 border-amber-200';
    if (statusLower.includes('closed') || statusLower.includes('resolved'))
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (statusLower.includes('cancelled')) return 'bg-red-50 text-red-700 border-red-200';
    return 'bg-slate-50 text-slate-700 border-slate-200';
  };

  const getPriorityStyle = (priority: string) => {
    const priorityLower = priority?.toLowerCase() || '';
    if (priorityLower.includes('critical')) return 'bg-red-100 text-red-800 border-red-300 font-semibold';
    if (priorityLower.includes('high') || priorityLower.includes('urgent'))
      return 'bg-red-50 text-red-700 border-red-200 font-semibold';
    if (priorityLower.includes('medium')) return 'bg-orange-50 text-orange-700 border-orange-200 font-medium';
    if (priorityLower.includes('low')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    return 'bg-slate-50 text-slate-600 border-slate-200';
  };

  const formatDate = (date: string) =>
    moment(date).calendar(null, {
      sameDay: '[Today] h:mm A',
      lastDay: '[Yesterday] h:mm A',
      lastWeek: 'D MMM YYYY',
      sameElse: 'D MMM YYYY'
    });

  return (
    <div className="p-3 sm:p-6 md:p-8 bg-white">
      {/* Header */}
      <div className="mb-4 sm:mb-6 pb-4 border-b-4 border-blue-600">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900">Ticket Report</h1>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-1 sm:gap-x-5 sm:gap-y-1 text-xs sm:text-sm text-slate-600 mt-2">
              <div>
                <span className="font-semibold text-slate-700">Customer:</span>{' '}
                <span className="font-semibold text-blue-700">{customerName || 'All Customers'}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-700">Generated:</span>{' '}
                <span className="whitespace-nowrap">{moment().format('DD MMM YYYY, h:mm A')}</span>
              </div>
            </div>
          </div>
          <div className="self-start sm:self-auto shrink-0 bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 px-4 py-2 rounded-lg text-center shadow-sm">
            <p className="text-xs font-medium text-blue-700">Total Tickets</p>
            <p className="text-xl sm:text-2xl font-bold text-indigo-900">{tickets.length}</p>
          </div>
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3">
        {tickets.map((t, i) => {
          const agentName = t.agents_user ? `${t.agents_user.first_name} ${t.agents_user.last_name}` : '-';
          const supportLevel = supportLevelOptions.find(o => o.id == t.support_level_id)?.lavel_name || 'N/A';
          const priority = t.sla_priority?.priority || 'N/A';

          return (
            <div
              key={t.id}
              className={`rounded-lg border border-slate-200 p-3.5 shadow-sm ${
                i % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  #{t.ticket_number}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${getStatusStyle(t.status)}`}
                  >
                    {t.status}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] border ${getPriorityStyle(priority)}`}
                  >
                    {priority}
                  </span>
                </div>
              </div>

              <p className="text-sm font-medium text-slate-900 mb-2.5 leading-snug">{t.subject}</p>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <div>
                  <span className="text-slate-400">Agent:</span>{' '}
                  <span className="font-medium text-slate-700">{agentName}</span>
                </div>
                <div>
                  <span className="text-slate-400">Level:</span>{' '}
                  <span className="font-medium text-slate-700">{supportLevel}</span>
                </div>
                <div>
                  <span className="text-slate-400">Req:</span> {formatDate(t.created_at)}
                </div>
                <div>
                  <span className="text-slate-400">Upd:</span> {formatDate(t.updated_at)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop / Tablet Table View */}
      <div className="hidden md:block w-full overflow-x-auto rounded-lg border border-slate-200 shadow-sm">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
              <th className="px-3.5 py-3 text-left font-semibold whitespace-nowrap border-r border-blue-500/40">
                Ticket #
              </th>
              <th className="px-3.5 py-3 text-left font-semibold min-w-[200px] border-r border-blue-500/40">
                Subject
              </th>
              <th className="px-3.5 py-3 text-left font-semibold whitespace-nowrap border-r border-blue-500/40">
                Agent
              </th>
              <th className="px-3.5 py-3 text-left font-semibold whitespace-nowrap border-r border-blue-500/40">
                Status
              </th>
              <th className="px-3.5 py-3 text-left font-semibold whitespace-nowrap border-r border-blue-500/40">
                Priority
              </th>
              <th className="px-3.5 py-3 text-left font-semibold whitespace-nowrap border-r border-blue-500/40">
                Support Level
              </th>
              <th className="px-3.5 py-3 text-left font-semibold whitespace-nowrap border-r border-blue-500/40">
                Requested At
              </th>
              <th className="px-3.5 py-3 text-left font-semibold whitespace-nowrap">Updated At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {tickets.map((t, i) => (
              <tr
                key={t.id}
                className={`${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'} hover:bg-blue-50/50 transition-colors`}
              >
                <td className="border-r border-slate-200 whitespace-nowrap px-3.5 py-2.5 font-mono text-xs text-blue-700 font-semibold">
                  {t.ticket_number}
                </td>
                <td className="border-r border-slate-200 px-3.5 py-2.5 text-slate-800">{t.subject}</td>
                <td className="border-r border-slate-200 px-3.5 py-2.5 whitespace-nowrap text-slate-700">
                  {t.agents_user ? `${t.agents_user.first_name} ${t.agents_user.last_name}` : '-'}
                </td>
                <td className="border-r border-slate-200 px-3.5 py-2.5 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusStyle(t.status)}`}
                  >
                    {t.status}
                  </span>
                </td>
                <td className="border-r border-slate-200 px-3.5 py-2.5 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${getPriorityStyle(t.sla_priority?.priority)}`}
                  >
                    {t.sla_priority?.priority || 'N/A'}
                  </span>
                </td>
                <td className="border-r border-slate-200 px-3.5 py-2.5 whitespace-nowrap text-slate-700">
                  {supportLevelOptions.find(o => o.id == t.support_level_id)?.lavel_name || 'N/A'}
                </td>
                <td className="border-r border-slate-200 px-3.5 py-2.5 text-xs whitespace-nowrap text-slate-600">
                  {formatDate(t.created_at)}
                </td>
                <td className="px-3.5 py-2.5 text-xs whitespace-nowrap text-slate-600">
                  {formatDate(t.updated_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
