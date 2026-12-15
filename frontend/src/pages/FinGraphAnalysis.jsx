import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { getFinGraphAnalysis, getPortfolio } from '../services/portfolio';
import { ArrowLeft, RefreshCw, AlertCircle, Share2, Network, ShieldAlert, CheckCircle2, Info } from 'lucide-react';
import ForceGraph2D from 'react-force-graph-2d';

export default function FinGraphAnalysis() {
  const { portfolioId } = useParams();
  const [portfolioData, setPortfolioData] = useState(null);
  const [finGraphData, setFinGraphData] = useState(null);
  const [period, setPeriod] = useState('1Y');
  const [correlationThreshold, setCorrelationThreshold] = useState(0.70);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCommunity, setSelectedCommunity] = useState(null);
  const [selectedStock, setSelectedStock] = useState(null);
  const [graphDimensions, setGraphDimensions] = useState({ width: 600, height: 400 });
  const graphContainerRef = useRef(null);
  const forceGraphRef = useRef();

  const periods = ['1M', '3M', '6M', '1Y'];

  useEffect(() => {
    const handleResize = () => {
      if (graphContainerRef.current) {
        setGraphDimensions({
          width: graphContainerRef.current.offsetWidth,
          height: graphContainerRef.current.offsetHeight || 400
        });
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const fetchData = async (forceRefresh = false) => {
    if (!forceRefresh) setLoading(true);
    else setRefreshing(true);
    
    setError(null);
    try {
      if (!portfolioData) {
        const port = await getPortfolio(portfolioId);
        setPortfolioData(port);
      }
      const data = await getFinGraphAnalysis(portfolioId, period, correlationThreshold);
      setFinGraphData(data);
      setSelectedCommunity(null);
      setSelectedStock(null);
      
      // Auto-fit graph
      setTimeout(() => {
        if (forceGraphRef.current) {
          forceGraphRef.current.zoomToFit(400, 20);
        }
      }, 100);

    } catch (err) {
      setError(err.message || 'Unable to load FinGraph analysis. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [portfolioId, period]);

  const handlePeriodChange = (p) => {
    if (p !== period) setPeriod(p);
  };

  const handleThresholdChange = (e) => {
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) setCorrelationThreshold(val);
  };

  const handleThresholdBlur = () => {
    fetchData(true);
  };

  const formatPercent = (val) => {
    if (val === undefined || val === null) return '--';
    return `${(val * 100).toFixed(0)}%`;
  };

  const formatNumber = (val) => {
    if (val === undefined || val === null) return '--';
    return val.toFixed(2);
  };

  // Node coloring
  const getNodeColor = (node) => {
    if (selectedStock && node.id === selectedStock) return '#F59E0B'; // Highlight selected
    if (selectedCommunity && finGraphData) {
      const comm = finGraphData.communities.find(c => c.communityId === selectedCommunity);
      if (comm && comm.stocks.includes(node.id)) return '#3B82F6'; // Highlight community
    }
    return '#10B981'; // Default
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className="animate-pulse space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[1,2,3,4].map(i => <div key={i} className="h-32 bg-card border border-border rounded-xl"></div>)}
          </div>
          <div className="h-24 bg-card border border-border rounded-xl"></div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="h-[400px] bg-card border border-border rounded-xl"></div>
            <div className="h-[400px] bg-card border border-border rounded-xl"></div>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="bg-card border border-error/50 rounded-xl p-10 text-center flex flex-col items-center justify-center">
          <AlertCircle size={48} className="text-error mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">Error</h2>
          <p className="text-text-secondary mb-6">{error}</p>
          <button 
            onClick={() => fetchData(true)}
            className="bg-primary text-white px-6 py-2 rounded-lg font-semibold hover:bg-primary/90 transition-colors flex items-center gap-2"
          >
            <RefreshCw size={18} /> Retry
          </button>
        </div>
      );
    }

    if (finGraphData && finGraphData.stocksAnalyzed === 0) {
      return (
        <div className="bg-card border border-border rounded-xl p-10 text-center flex flex-col items-center justify-center">
          <ShieldAlert size={48} className="text-text-secondary mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">Insufficient Historical Data</h2>
          <p className="text-text-secondary mb-6">More historical price data is required to calculate reliable stock relationships.</p>
          <Link to={`/portfolio`} className="bg-primary text-white px-6 py-2 rounded-lg font-semibold hover:bg-primary/90 transition-colors">
            Back to Portfolio
          </Link>
        </div>
      );
    }

    if (!finGraphData) return null;

    const highestExposure = finGraphData.communities.length > 0 
      ? Math.max(...finGraphData.communities.map(c => c.portfolioExposure)) 
      : 0;

    // Graph Data
    const graphNodes = [];
    const graphLinks = [];
    const nodeSet = new Set();
    
    // We get nodes from mstEdges + correlation matrix to ensure all analyzed stocks are present
    finGraphData.correlationMatrix.forEach(row => {
      if (!nodeSet.has(row.symbol)) {
        nodeSet.add(row.symbol);
        graphNodes.push({ id: row.symbol, val: 5 });
      }
    });

    finGraphData.mstEdges.forEach(edge => {
      graphLinks.push({
        source: edge.source,
        target: edge.target,
        correlation: edge.correlation,
        distance: edge.distance
      });
    });
    
    const graphData = { nodes: graphNodes, links: graphLinks };

    return (
      <div className="space-y-8 animate-fadeIn">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary flex items-center gap-2 mb-2">
              <Network size={16} /> Stocks Analyzed
            </h3>
            <div className="text-3xl font-bold text-text">
              {finGraphData.stocksAnalyzed}
            </div>
          </div>
          
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary flex items-center gap-2 mb-2">
              <Share2 size={16} /> Communities
            </h3>
            <div className="text-3xl font-bold text-text">
              {finGraphData.communities.length}
            </div>
          </div>
          
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary flex items-center gap-2 mb-2">
              <AlertCircle size={16} /> Hidden Concentration
            </h3>
            <div className={`text-3xl font-bold ${finGraphData.hiddenConcentrationDetected ? 'text-red-500' : 'text-green-500'}`}>
              {finGraphData.hiddenConcentrationDetected ? 'DETECTED' : 'NONE'}
            </div>
          </div>
          
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-medium text-text-secondary flex items-center gap-2 mb-2">
              <ShieldAlert size={16} /> Highest Exposure
            </h3>
            <div className="text-3xl font-bold text-text">
              {formatPercent(highestExposure)}
            </div>
          </div>
        </div>

        {/* Concentration Alert */}
        {finGraphData.hiddenConcentrationDetected ? (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="p-3 bg-red-500/20 rounded-full flex-shrink-0">
              <AlertCircle size={24} className="text-red-500" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-red-500 mb-1">Hidden concentration detected</h3>
              {finGraphData.communities.filter(c => c.concentrationLevel === 'HIGH' || c.concentrationLevel === 'MEDIUM').map(c => (
                <p key={c.communityId} className="text-text">
                  <span className="font-semibold">{formatPercent(c.portfolioExposure)}</span> of your portfolio is exposed to <span className="font-semibold">{c.stocks.join(' • ')}</span> (Community {c.communityId}).
                </p>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="p-3 bg-green-500/20 rounded-full flex-shrink-0">
              <CheckCircle2 size={24} className="text-green-500" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-green-500 mb-1">No significant community concentration detected</h3>
              <p className="text-text">Your portfolio holdings are well diversified across different relationship networks.</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Community Exposure Bars */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-text group relative inline-flex items-center gap-2">
                Community Exposure
                <Info size={16} className="text-text-secondary cursor-help" />
                <span className="absolute hidden group-hover:block w-64 p-2 bg-secondary text-xs text-text border border-border rounded shadow-lg -top-2 left-full ml-2 z-10">
                  The percentage of portfolio value represented by stocks belonging to this community.
                </span>
              </h2>
            </div>
            <div className="flex-1 space-y-6 overflow-y-auto">
              {finGraphData.communities.map(c => (
                <div 
                  key={c.communityId} 
                  className={`p-4 rounded-lg border transition-colors cursor-pointer ${selectedCommunity === c.communityId ? 'border-primary bg-primary/5' : 'border-border hover:border-text-secondary/50'}`}
                  onClick={() => setSelectedCommunity(selectedCommunity === c.communityId ? null : c.communityId)}
                >
                  <div className="flex justify-between mb-2">
                    <div>
                      <span className="font-bold text-text block">Community {c.communityId}</span>
                      <span className="text-sm text-text-secondary">{c.stocks.join(' • ')}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-text block">{formatPercent(c.portfolioExposure)}</span>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        c.concentrationLevel === 'HIGH' ? 'bg-red-500/20 text-red-500' :
                        c.concentrationLevel === 'MEDIUM' ? 'bg-yellow-500/20 text-yellow-500' :
                        'bg-green-500/20 text-green-500'
                      }`}>
                        {c.concentrationLevel}
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-secondary rounded-full h-2 mt-2">
                    <div 
                      className={`h-2 rounded-full ${
                        c.concentrationLevel === 'HIGH' ? 'bg-red-500' :
                        c.concentrationLevel === 'MEDIUM' ? 'bg-yellow-500' :
                        'bg-primary'
                      }`}
                      style={{ width: `${Math.min(c.portfolioExposure * 100, 100)}%` }}
                    ></div>
                  </div>
                </div>
              ))}
              {finGraphData.communities.length === 0 && (
                <p className="text-text-secondary text-center py-8">No communities detected.</p>
              )}
            </div>
          </div>

          {/* MST Network Visualization */}
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-xl font-bold text-text group relative inline-flex items-center gap-2">
                  Minimum Spanning Tree
                  <Info size={16} className="text-text-secondary cursor-help" />
                  <span className="absolute hidden group-hover:block w-64 p-2 bg-secondary text-xs text-text border border-border rounded shadow-lg -top-2 right-full mr-2 z-10">
                    A simplified network backbone connecting all analyzed stocks using correlation-based distance. Hover to see correlations.
                  </span>
                </h2>
                <p className="text-sm text-text-secondary">Simplified backbone of the stock relationship network.</p>
              </div>
            </div>
            <div className="flex-1 w-full bg-[#1e293b]/50 rounded-lg overflow-hidden border border-border relative min-h-[400px]" ref={graphContainerRef}>
              {graphDimensions.width > 0 && (
                <ForceGraph2D
                  ref={forceGraphRef}
                  width={graphDimensions.width}
                  height={graphDimensions.height}
                  graphData={graphData}
                  nodeLabel="id"
                  nodeColor={getNodeColor}
                  nodeRelSize={6}
                  linkColor={() => 'rgba(255,255,255,0.2)'}
                  linkWidth={2}
                  linkLabel={(link) => `Source: ${link.source.id || link.source}<br/>Target: ${link.target.id || link.target}<br/>Correlation: ${formatNumber(link.correlation)}<br/>Distance: ${formatNumber(link.distance)}`}
                  onNodeClick={(node) => setSelectedStock(selectedStock === node.id ? null : node.id)}
                  d3VelocityDecay={0.3}
                />
              )}
            </div>
          </div>
        </div>

        {/* Selected Stock Details */}
        {selectedStock && (
          <div className="bg-primary/10 border border-primary/20 rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-primary flex items-center gap-2 mb-4">
              <Network size={20} /> Stock Detail: {selectedStock}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-sm text-text-secondary mb-1">Community Memberships</p>
                {finGraphData.communities.filter(c => c.stocks.includes(selectedStock)).map(c => (
                  <div key={c.communityId} className="text-text font-medium">
                    Community {c.communityId} (Exposure: {formatPercent(c.portfolioExposure)})
                  </div>
                ))}
              </div>
              <div>
                <p className="text-sm text-text-secondary mb-1">Top Correlations</p>
                <div className="flex flex-wrap gap-2">
                  {finGraphData.correlationMatrix
                    .find(r => r.symbol === selectedStock)
                    ?.correlations && Object.entries(finGraphData.correlationMatrix.find(r => r.symbol === selectedStock).correlations)
                    .filter(([sym, corr]) => sym !== selectedStock && corr !== null)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5)
                    .map(([sym, corr]) => (
                      <span key={sym} className="px-2 py-1 bg-secondary rounded text-sm text-text">
                        {sym}: <span className={corr > 0.7 ? 'text-green-500' : corr < -0.3 ? 'text-red-500' : 'text-text'}>{formatNumber(corr)}</span>
                      </span>
                    ))
                  }
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Correlation Matrix */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm overflow-hidden">
          <div className="flex items-center gap-2 mb-6">
            <h2 className="text-xl font-bold text-text group relative inline-flex items-center gap-2">
              Stock Correlation Matrix
              <Info size={16} className="text-text-secondary cursor-help" />
              <span className="absolute hidden group-hover:block w-64 p-2 bg-secondary text-xs text-text border border-border rounded shadow-lg -top-2 left-full ml-2 z-10">
                Measures how similarly two stocks have moved historically. 1.0 means identical, -1.0 means opposite.
              </span>
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-center border-collapse text-sm">
              <thead>
                <tr>
                  <th className="p-3 font-medium text-text-secondary border-b border-border sticky left-0 bg-card z-10"></th>
                  {finGraphData.correlationMatrix.map(row => (
                    <th key={row.symbol} className="p-3 font-medium text-text-secondary border-b border-border min-w-[80px]">{row.symbol}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {finGraphData.correlationMatrix.map(row => (
                  <tr key={row.symbol}>
                    <td className="p-3 font-bold text-text border-r border-border text-left sticky left-0 bg-card z-10">{row.symbol}</td>
                    {finGraphData.correlationMatrix.map(colRow => {
                      const val = row.correlations[colRow.symbol];
                      let bgColor = 'transparent';
                      let textColor = 'text-text';
                      
                      if (val !== undefined && val !== null) {
                        if (row.symbol !== colRow.symbol) {
                          if (val > 0.7) { bgColor = 'rgba(16, 185, 129, 0.2)'; textColor = 'text-green-400'; }
                          else if (val > 0.3) { bgColor = 'rgba(16, 185, 129, 0.1)'; textColor = 'text-green-300'; }
                          else if (val < -0.3) { bgColor = 'rgba(239, 68, 68, 0.1)'; textColor = 'text-red-300'; }
                          else if (val < -0.7) { bgColor = 'rgba(239, 68, 68, 0.2)'; textColor = 'text-red-400'; }
                        } else {
                          textColor = 'text-text-secondary';
                        }
                      }
                      
                      return (
                        <td 
                          key={`${row.symbol}-${colRow.symbol}`} 
                          className={`p-3 font-medium ${textColor} border-b border-border/50 transition-colors hover:bg-white/5`}
                          style={{ backgroundColor: bgColor }}
                          title={`${row.symbol} vs ${colRow.symbol}: ${val !== undefined && val !== null ? val.toFixed(4) : 'N/A'}`}
                        >
                          {val !== undefined && val !== null ? val.toFixed(2) : '--'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background pb-12 font-sans">
      <Navbar />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Link to="/portfolio" className="text-text-secondary hover:text-primary transition-colors p-1 bg-secondary rounded-md">
                <ArrowLeft size={18} />
              </Link>
              <h1 className="text-3xl font-bold text-text">FinGraph Analysis</h1>
            </div>
            <p className="text-text-secondary">
              Understand how your holdings are connected and identify hidden portfolio concentration.
              {portfolioData && <span className="ml-2 text-primary">({portfolioData.name})</span>}
            </p>
          </div>

          <div className="flex flex-col md:flex-row items-start md:items-center gap-4 w-full md:w-auto bg-card p-3 rounded-xl border border-border">
            {/* Period Selector */}
            <div className="flex flex-col">
              <label className="text-xs text-text-secondary mb-1">Period</label>
              <div className="flex bg-secondary p-1 rounded-lg border border-border">
                {periods.map(p => (
                  <button
                    key={p}
                    onClick={() => handlePeriodChange(p)}
                    className={`px-3 py-1 rounded-md text-sm font-semibold transition-colors ${
                      period === p 
                        ? 'bg-card text-text shadow-sm border border-border' 
                        : 'text-text-secondary hover:text-text'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Threshold Input */}
            <div className="flex flex-col w-full md:w-32">
              <label className="text-xs text-text-secondary mb-1">Correlation Threshold</label>
              <input 
                type="number" 
                step="0.05"
                min="0"
                max="1"
                value={correlationThreshold}
                onChange={handleThresholdChange}
                onBlur={handleThresholdBlur}
                className="bg-secondary border border-border rounded-lg px-3 py-1.5 text-text text-sm focus:outline-none focus:border-primary"
              />
            </div>
            
            <button 
              onClick={() => fetchData(true)}
              disabled={loading || refreshing}
              className="mt-5 bg-primary text-white hover:bg-primary/90 px-4 py-1.5 rounded-lg transition-colors flex items-center gap-2 text-sm font-semibold whitespace-nowrap"
            >
              {refreshing ? <RefreshCw size={16} className="animate-spin" /> : 'Run Analysis'}
            </button>
          </div>
        </div>

        {renderContent()}

      </main>
    </div>
  );
}
