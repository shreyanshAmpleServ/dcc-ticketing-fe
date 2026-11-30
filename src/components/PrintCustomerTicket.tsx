import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import moment from 'moment';
import { ticketsCustomerFn } from 'services/Ticket';
import { X, Download, FileText, User } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supportLevelOptions } from 'pages/Ticket/ManageTickets';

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
    <div className="fixed inset-0 !mt-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white w-full lg:w-[90%] max-w-7xl h-[90vh] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* ================= HEADER ================= */}
        <div className="flex items-center justify-between px-6 py-4 border-b bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
          <div className="flex items-center gap-3">
            <FileText size={22} />
            <div>
              <h2 className="text-lg font-semibold">Ticket Report Preview</h2>
              <p className="text-sm text-blue-100 flex items-center gap-2">
                <User size={14} />
                {customerFilter?.label}
                {!isLoading && (
                  <span className="ml-2 px-2 py-0.5 bg-white/20 rounded-full text-xs">{tickets.length} tickets</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleDownloadPDF}
              disabled={isLoading || isGenerating || tickets.length === 0}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-white text-blue-700 rounded-lg hover:bg-blue-50 disabled:opacity-50"
            >
              <Download size={16} />
              {isGenerating ? 'Generating…' : 'Download PDF'}
            </button>

            <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* ================= PREVIEW ================= */}
        <div className="flex-1 overflow-auto p-6 bg-gray-50">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin h-10 w-10 border-b-2 border-blue-600 rounded-full" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="text-center text-gray-500 mt-20">No tickets found</div>
          ) : (
            <div className="bg-white rounded-lg shadow-sm">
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
    if (statusLower.includes('open') || statusLower.includes('new')) return 'text-blue-700 font-medium';
    if (statusLower.includes('progress') || statusLower.includes('pending')) return 'text-amber-700 font-medium';
    if (statusLower.includes('closed') || statusLower.includes('resolved')) return 'text-green-700 font-medium';
    if (statusLower.includes('cancelled')) return 'text-red-700 font-medium';
    return 'text-gray-700';
  };

  const getPriorityStyle = (priority: string) => {
    const priorityLower = priority?.toLowerCase() || '';
    if (priorityLower.includes('high') || priorityLower.includes('urgent')) return 'text-red-700 font-bold';
    if (priorityLower.includes('critical')) return 'text-red-900 font-bold';
    if (priorityLower.includes('medium')) return 'text-orange-700 font-semibold';
    if (priorityLower.includes('low')) return 'text-green-700';
    return 'text-gray-700';
  };

  return (
    <div className="p-8 bg-white">
      {/* Header */}
      <div className="mb-6 pb-4 border-b-4 border-blue-600">
        <div className="flex justify-between">
          <div>
            <h1 className="text-3xl font-bold">Ticket Report</h1>
            <div className="flex gap-4 text-sm text-gray-600 mt-2">
              <span className="font-semibold">Customer:</span>
              <span className="font-semibold text-blue-900"> {customerName}</span>
              <span className="font-semibold">Generated:</span> {moment().format('DD MMM YYYY, h:mm A')}
            </div>
          </div>
          <div className="bg-blue-100 !px-4 !py-2 !pb-3 rounded-lg text-center">
            <p className="text-xs text-blue-700">Total Tickets</p>
            <p className="text-2xl font-bold text-blue-900">{tickets.length}</p>
          </div>
        </div>
      </div>

      {/* Table */}
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-gray-100">
            <th className="border px-3 py-2">Ticket #</th>
            <th className="border px-3 py-2">Subject</th>
            <th className="border px-3 py-2">Agent</th>
            <th className="border px-3 py-2">Status</th>
            <th className="border px-3 py-2">Priority</th>
            <th className="border px-3 py-2">Support Level</th>
            <th className="border px-3 py-2">Requested At</th>
            <th className="border px-3 py-2">Updated At</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t, i) => (
            <tr key={t.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/70'}>
              <td className="border whitespace-nowrap px-3 py-2.5 font-mono text-xs text-blue-700 font-semibold">
                {t.ticket_number}
              </td>
              <td className="border px-3 py-2">{t.subject}</td>
              <td className="border px-3 py-2">
                {t.agents_user ? t?.agents_user?.first_name + ' ' + t?.agents_user?.last_name : '-'}
              </td>
              <td className={`border px-3 py-2 ${getStatusStyle(t.status)}`}>{t.status}</td>
              <td className={`border px-3 py-2 ${getPriorityStyle(t.sla_priority?.priority)}`}>
                {t.sla_priority?.priority || 'N/A'}
              </td>
              <td className={`border  px-3 py-2 whitespace-nowrap `}>
                {supportLevelOptions.find(o => o.id == t.support_level_id)?.lavel_name || 'N/A'}
              </td>
              <td className="border px-3 py-2 text-xs">
                {moment(t.created_at).calendar(null, {
                  sameDay: '[Today] h:mm A',
                  lastDay: '[Yesterday] h:mm A',
                  lastWeek: 'D MMM YYYY',
                  sameElse: 'D MMM YYYY'
                })}
              </td>
              <td className="border px-3 py-2 text-xs">
                {moment(t.updated_at).calendar(null, {
                  sameDay: '[Today] h:mm A',
                  lastDay: '[Yesterday] h:mm A',
                  lastWeek: 'D MMM YYYY',
                  sameElse: 'D MMM YYYY'
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
