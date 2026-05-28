import React, { useState } from 'react';
import { ClipboardCopy, Download, FileSpreadsheet, Trash2, CheckCircle2, AlertCircle, PlusCircle } from 'lucide-react';

export default function App() {
  const [inputText, setInputText] = useState('');
  const [tableData, setTableData] = useState([]);
  const [message, setMessage] = useState({ text: '', type: '' });

  // 書き出す列の定義（全14項目）
  const headers = [
    "No.", "実施日", "クライアント名", "案件名", "氏名", 
    "管理メモ", "開始時間", "終了時間", "休憩時間", "案件担当者", 
    "個別給与", "個別経費", "合計金額", "報告備考"
  ];

  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  const cleanText = (text) => {
    if (!text) return "";
    return text.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
  };

  const cleanAmount = (text) => {
    if (!text) return "";
    let cleaned = cleanText(text);
    if (/^[¥￥]?\s*[\d,]+$/.test(cleaned)) {
        cleaned = cleaned.replace(/[¥￥,]/g, '').trim();
    }
    return cleaned;
  };

  const handleParse = (dataToParse = inputText) => {
    let newRows = [];
    const sourceData = typeof dataToParse === 'string' ? dataToParse : inputText;

    if (!sourceData.trim()) {
      showMessage('データを入力してください。', 'error');
      return;
    }

    try {
      if (sourceData.includes('<table')) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(sourceData, 'text/html');
        const tables = doc.querySelectorAll('table');
        let targetTable = null;
        
        for (let table of tables) {
            const firstRowText = table.querySelector('tr')?.innerText || '';
            if (firstRowText.includes('No.') && firstRowText.includes('実施日')) {
                targetTable = table;
                break;
            }
        }
        
        if (!targetTable && tables.length > 0) targetTable = tables[0];

        if (targetTable) {
          const trs = targetTable.querySelectorAll('tr');
          trs.forEach(tr => {
            const cells = tr.querySelectorAll('th, td');
            const rowData = Array.from(cells).map(cell => cleanText(cell.innerText));
            if (rowData.length > 0 && !rowData.some(col => col.includes("No."))) {
              // 必要な14列に整形（金額系はカンマ除去）
              const processedRow = [
                "", rowData[1], rowData[2], rowData[3], rowData[4], 
                rowData[5], rowData[6], rowData[7], rowData[8], rowData[9],
                cleanAmount(rowData[10]), cleanAmount(rowData[11]), cleanAmount(rowData[12]), rowData[13]
              ];
              newRows.push(processedRow);
            }
          });
        }
      } else {
        const lines = sourceData.split('\n');
        lines.forEach(line => {
          const cols = line.split('\t').map(c => cleanText(c));
          if (cols.length >= 14 && !cols.some(c => c.includes("No."))) {
            const processedRow = [
                "", cols[1], cols[2], cols[3], cols[4], 
                cols[5], cols[6], cols[7], cols[8], cols[9],
                cleanAmount(cols[10]), cleanAmount(cols[11]), cleanAmount(cols[12]), cols[13]
            ];
            newRows.push(processedRow);
          }
        });
      }

      if (newRows.length === 0) {
        showMessage('テーブルデータを抽出できませんでした。', 'error');
        return;
      }

      setTableData(prevData => {
        let combinedData = prevData.length === 0 ? [headers] : prevData;
        const appended = [...combinedData, ...newRows];
        for (let i = 1; i < appended.length; i++) appended[i][0] = i; 
        return appended;
      });

      setInputText('');
      showMessage(`${newRows.length} 件追加しました。`, 'success');
    } catch (error) {
      showMessage('解析エラーが発生しました。', 'error');
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const htmlData = e.clipboardData.getData('text/html');
    handleParse(htmlData || e.clipboardData.getData('text/plain'));
  };

  const clearData = () => {
    if(window.confirm('全データをクリアしますか？')) {
        setInputText('');
        setTableData([]);
    }
  };

  const copyToClipboard = () => {
    if (tableData.length === 0) return;
    const tsv = tableData.map(e => e.join("\t")).join("\n");
    navigator.clipboard.writeText(tsv).then(() => showMessage('コピーしました！'));
  };

  const downloadCSV = () => {
    const content = "\uFEFF" + tableData.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "procas_export.csv";
    link.click();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="border-b pb-4">
          <h1 className="text-2xl font-bold">抽出ツール（14項目版）</h1>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-5 rounded-xl shadow-sm border flex flex-col h-full">
            <h2 className="font-semibold mb-2">データの貼り付け</h2>
            <textarea
              className="w-full flex-grow min-h-[200px] p-3 border rounded-lg bg-slate-50"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onPaste={handlePaste}
              placeholder="Ctrl+Vでペースト"
            />
            <button onClick={() => handleParse(inputText)} className="mt-4 w-full bg-pink-500 text-white py-2 rounded-lg">追加</button>
            <button onClick={clearData} className="mt-2 text-red-500 text-sm">全てクリア</button>
          </div>

          <div className="lg:col-span-2 bg-white p-5 rounded-xl shadow-sm border">
            <div className="flex justify-between mb-4">
              <h2 className="font-semibold">蓄積データ ({tableData.length > 0 ? tableData.length - 1 : 0}件)</h2>
              <div className="flex gap-2">
                <button onClick={copyToClipboard} className="bg-slate-800 text-white px-4 py-2 rounded text-sm">コピー</button>
                <button onClick={downloadCSV} className="bg-green-600 text-white px-4 py-2 rounded text-sm">CSV保存</button>
              </div>
            </div>
            <div className="overflow-auto max-h-[500px]">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-200 sticky top-0">
                  <tr>{headers.map(h => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {tableData.slice(1).map((row, i) => (
                    <tr key={i} className="border-b">{row.map((c, j) => <td key={j} className="px-4 py-2">{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}