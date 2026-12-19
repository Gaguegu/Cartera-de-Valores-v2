import React, { useState, useEffect, useRef } from 'react';
import { Operation, StockPosition, Broker, ClosedPosition } from '../../types/portfolio';
import { formatEUR, formatNumber, roundEUR, calculateSaleCostBasis, getPositionPmcWithCommValue } from '../../utils/formatters';
import { POPULAR_MARKET_STOCKS } from '../../data/marketDatabase';
import {
  X,
  PlusCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Coins,
  AlertCircle,
  Briefcase,
  RotateCcw,
  ShieldCheck,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';

interface NewOperationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (operationData: {
    id?: string;
    type: 'Compra' | 'Venta';
    symbol: string;
    company: string;
    shares: number;
    price: number;
    totalEUR: number;
    commissionEUR: number;
    date: string;
    broker: string;
    overrideBuyTotalEUR?: number;
    overrideBuyPrice?: number;
  }) => void;
  availablePositions: StockPosition[];
  brokers: Broker[];
  prefilledSymbol?: string;
  prefilledCompany?: string;
  prefilledPrice?: number;
  initialType?: 'Compra' | 'Venta';
  operationToEdit?: Operation | null;
  editingClosedPosition?: ClosedPosition | null;
  onRegisterDividend?: (op: Operation) => void;
  allOperations?: Operation[];
}

export function NewOperationModal({
  isOpen,
  onClose,
  onSubmit,
  availablePositions,
  brokers,
  prefilledSymbol,
  prefilledCompany,
  prefilledPrice,
  initialType = 'Compra',
  operationToEdit,
  editingClosedPosition,
  onRegisterDividend,
  allOperations = [],
}: NewOperationModalProps) {
  const isEditing = Boolean(operationToEdit || editingClosedPosition);

  // Helper para obtener siempre el broker ACTIVO del usuario
  const getActiveBrokerName = () => {
    const active = brokers.find(b => b.active);
    return active ? active.name : (brokers[0]?.name || 'Trade Republic');
  };

  const [type, setType] = useState<'Compra' | 'Venta'>(initialType);
  const [symbol, setSymbol] = useState('');
  const [company, setCompany] = useState('');
  const [shares, setShares] = useState('');
  const [price, setPrice] = useState('');
  const [commissionEUR, setCommissionEUR] = useState('');
  const [date, setDate] = useState(new Date().toLocaleDateString('es-ES'));
  const [broker, setBroker] = useState(getActiveBrokerName());
  const [buyPriceOverride, setBuyPriceOverride] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const wasOpenRef = useRef(false);
  const lastInitKeyRef = useRef('');
  const initialBuyPriceOverrideRef = useRef('');
  const formRef = useRef<HTMLFormElement>(null);

  // Función para limpiar completamente el formulario y dejarlo sin datos
  const handleClearForm = () => {
    setSymbol('');
    setCompany('');
    setShares('');
    setPrice('');
    setCommissionEUR('');
    setDate(new Date().toLocaleDateString('es-ES'));
    setBroker(getActiveBrokerName());
    setBuyPriceOverride('');
    initialBuyPriceOverrideRef.current = '';
    setShowConfirm(false);
    setValidationError(null);
  };

  // Helper para admitir decimales libres con coma o punto sin bloqueos del navegador
  const handleDecimalChange = (setter: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    // Permite solo dígitos, comas y puntos
    val = val.replace(/[^0-9.,]/g, '');
    setter(val);
    if (validationError) setValidationError(null);
  };

  // Inicialización limpia únicamente al abrir o cambiar de operación objetivo
  // (evita que un refresco de cotizaciones en segundo plano borre lo que el usuario está escribiendo)
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      lastInitKeyRef.current = '';
      setShowConfirm(false);
      setValidationError(null);
      return;
    }

    const initKey = JSON.stringify({
      opId: operationToEdit?.id || '',
      closedId: editingClosedPosition?.id || '',
      prefSym: prefilledSymbol || '',
      prefComp: prefilledCompany || '',
      prefPrice: prefilledPrice ?? '',
      initType: initialType || 'Compra',
    });

    if (wasOpenRef.current && lastInitKeyRef.current === initKey) {
      return;
    }

    wasOpenRef.current = true;
    lastInitKeyRef.current = initKey;
    setShowConfirm(false);
    setValidationError(null);

    if (operationToEdit) {
      setType(operationToEdit.type);
      setSymbol(operationToEdit.symbol);
      setCompany(operationToEdit.company);
      setShares(operationToEdit.shares !== undefined ? String(operationToEdit.shares) : '');
      setPrice(operationToEdit.price !== undefined ? String(operationToEdit.price) : '');
      setCommissionEUR(
        operationToEdit.commissionEUR !== undefined ? String(operationToEdit.commissionEUR) : ''
      );
      setDate(operationToEdit.date || new Date().toLocaleDateString('es-ES'));
      setBroker(operationToEdit.broker || getActiveBrokerName());

      if (editingClosedPosition) {
        const refBuy =
          editingClosedPosition.buyPrice && editingClosedPosition.buyPrice > 0
            ? String(editingClosedPosition.buyPrice)
            : editingClosedPosition.totalBuyEUR && editingClosedPosition.shares > 0
            ? String(Number((editingClosedPosition.totalBuyEUR / editingClosedPosition.shares).toFixed(4)))
            : '';
        setBuyPriceOverride(refBuy);
        initialBuyPriceOverrideRef.current = refBuy;
      } else {
        setBuyPriceOverride('');
        initialBuyPriceOverrideRef.current = '';
      }
    } else if (prefilledSymbol) {
      const cleanSym = prefilledSymbol.trim().toUpperCase();
      setType(initialType || 'Compra');
      setSymbol(cleanSym);

      // Buscar primero en cartera, y si es nueva compra buscar en catálogo de cotizaciones
      const posMatch = availablePositions.find(p => p.symbol.toUpperCase() === cleanSym);
      const marketMatch = POPULAR_MARKET_STOCKS.find(
        m => (m.displaySymbol || m.symbol).toUpperCase() === cleanSym ||
             m.symbol.toUpperCase().startsWith(`${cleanSym}.`)
      );

      const resolvedCompany = prefilledCompany || posMatch?.company || marketMatch?.company || '';
      const resolvedPrice = prefilledPrice !== undefined && prefilledPrice > 0
        ? String(prefilledPrice)
        : (posMatch ? String(posMatch.currentPrice) : marketMatch ? String(marketMatch.priceEUR || marketMatch.price) : '');

      setCompany(resolvedCompany);
      setPrice(resolvedPrice);
      setShares('');
      setCommissionEUR('');
      setDate(new Date().toLocaleDateString('es-ES'));
      setBroker(getActiveBrokerName());
      setBuyPriceOverride('');
      initialBuyPriceOverrideRef.current = '';
    } else {
      // SIN DATOS: Pantalla limpia sin datos de sesiones anteriores
      handleClearForm();
      setType(initialType || 'Compra');
    }
  }, [isOpen, operationToEdit, editingClosedPosition, prefilledSymbol, prefilledCompany, prefilledPrice, initialType, availablePositions, brokers]);

  if (!isOpen) return null;

  // Conversión numérica segura admitiendo comas (ej. 8,50 -> 8.50)
  const numShares = shares === '' ? 0 : parseFloat(shares.replace(',', '.')) || 0;
  const numPrice = price === '' ? 0 : parseFloat(price.replace(',', '.')) || 0;
  const numCommission = commissionEUR === '' ? 0 : parseFloat(commissionEUR.replace(',', '.')) || 0;
  const numBuyOverride = buyPriceOverride.trim() === '' ? 0 : parseFloat(buyPriceOverride.replace(',', '.')) || 0;
  const totalEUR = roundEUR(numShares * numPrice);

  // Posición actual en cartera si existe para esta empresa
  const currentHolding = availablePositions.find(
    p => p.symbol.toUpperCase() === symbol.trim().toUpperCase()
  );

  // Comprobar si la operación que se edita existe realmente en el historial de operaciones
  const isLinkedSaleOp = Boolean(
    operationToEdit?.type === 'Venta' &&
      allOperations.some(o => String(o.id) === String(operationToEdit.id))
  );

  // Máximo de títulos vendibles al editar una venta parcial ya registrada
  const maxSellableShares = currentHolding
    ? isLinkedSaleOp &&
      operationToEdit &&
      operationToEdit.symbol.toUpperCase() === currentHolding.symbol.toUpperCase()
      ? currentHolding.shares + operationToEdit.shares
      : currentHolding.shares
    : 0;

  // Estimación de plusvalía / minusvalía si es venta (con comisiones de compra y FIFO idénticos a Cartera Cerrada)
  const { costBasis, avgCostPerShare } = calculateSaleCostBasis({
    symbol,
    sharesToSell: numShares,
    currentHolding,
    allOperations,
    excludeSaleOperationId: isLinkedSaleOp && operationToEdit ? operationToEdit.id : undefined,
  });

  // Preservar coste de compra exacto (ej. CEG 6890,00 €) o aplicar ajuste manual si el usuario edita precio compra ref.
  let effectiveCostBasis = costBasis;
  let effectiveAvgCostPerShare = avgCostPerShare;
  let overrideBuyTotalEUR: number | undefined;
  let overrideBuyPrice: number | undefined;

  if (editingClosedPosition && type === 'Venta') {
    const buyPriceChanged =
      buyPriceOverride.trim() !== initialBuyPriceOverrideRef.current.trim();
    const sharesChanged = operationToEdit ? numShares !== operationToEdit.shares : false;

    if (buyPriceChanged && numBuyOverride > 0) {
      effectiveAvgCostPerShare = numBuyOverride;
      effectiveCostBasis = roundEUR(numBuyOverride * numShares);
      overrideBuyTotalEUR = effectiveCostBasis;
      overrideBuyPrice = numBuyOverride;
    } else if (
      editingClosedPosition.totalBuyEUR &&
      editingClosedPosition.totalBuyEUR > 0 &&
      !sharesChanged &&
      (costBasis === 0 || !isLinkedSaleOp || Math.abs(costBasis - editingClosedPosition.totalBuyEUR) <= 0.5)
    ) {
      effectiveCostBasis = editingClosedPosition.totalBuyEUR;
      effectiveAvgCostPerShare =
        editingClosedPosition.buyPrice && editingClosedPosition.buyPrice > 0
          ? editingClosedPosition.buyPrice
          : numShares > 0
          ? effectiveCostBasis / numShares
          : 0;
      overrideBuyTotalEUR = effectiveCostBasis;
      overrideBuyPrice = editingClosedPosition.buyPrice;
    } else if (costBasis === 0 && numBuyOverride > 0) {
      effectiveAvgCostPerShare = numBuyOverride;
      effectiveCostBasis = roundEUR(numBuyOverride * numShares);
      overrideBuyTotalEUR = effectiveCostBasis;
      overrideBuyPrice = numBuyOverride;
    }
  }

  const effectivePmc = getPositionPmcWithCommValue(currentHolding) || effectiveAvgCostPerShare;
  const grossSaleEUR = roundEUR(numShares * numPrice);
  const netProceeds = Number((grossSaleEUR - numCommission).toFixed(2));
  const estimatedGainEUR = effectiveCostBasis > 0
    ? Number((netProceeds - effectiveCostBasis).toFixed(2))
    : Number((grossSaleEUR - numCommission).toFixed(2));
  const estimatedGainPercent = effectiveCostBasis > 0 ? (estimatedGainEUR / effectiveCostBasis) * 100 : 0;
  const isOverSelling = Boolean(
    type === 'Venta' &&
      currentHolding &&
      (!editingClosedPosition || isLinkedSaleOp) &&
      numShares > maxSellableShares
  );

  const handleSymbolChange = (sym: string) => {
    setSymbol(sym);
    if (validationError) setValidationError(null);
    const clean = sym.trim().toUpperCase();
    const posMatch = availablePositions.find(p => p.symbol.toUpperCase() === clean);
    const marketMatch = POPULAR_MARKET_STOCKS.find(
      m => (m.displaySymbol || m.symbol).toUpperCase() === clean ||
           m.symbol.toUpperCase().startsWith(`${clean}.`)
    );

    if (posMatch) {
      setCompany(posMatch.company);
      if (!price) {
        setPrice(String(posMatch.currentPrice));
      }
    } else if (marketMatch) {
      setCompany(marketMatch.company);
      if (!price) {
        setPrice(String(marketMatch.priceEUR || marketMatch.price));
      }
    }
  };

  const handleSelectPortfolioStock = (stockSymbol: string) => {
    const match = availablePositions.find(p => p.symbol.toUpperCase() === stockSymbol.toUpperCase());
    if (match) {
      setSymbol(match.symbol);
      setCompany(match.company);
      setPrice(String(match.currentPrice));
      if (validationError) setValidationError(null);
    }
  };

  // Al pulsar Intro (Enter) en una casilla, pasa a la siguiente sin guardar ni enviar el formulario
  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter') return;
    const target = e.target as HTMLElement;
    if (!target) return;
    const tag = target.tagName.toLowerCase();
    if (tag !== 'input' && tag !== 'select') return;

    e.preventDefault();
    const form = formRef.current;
    if (!form) return;

    const focusable = Array.from(
      form.querySelectorAll<HTMLElement>(
        'input:not([disabled]):not([type="hidden"]), select:not([disabled])'
      )
    ).filter(el => el.offsetParent !== null);

    const idx = focusable.indexOf(target);
    if (idx >= 0 && idx < focusable.length - 1) {
      focusable[idx + 1].focus();
    } else {
      const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]:not([disabled])');
      if (submitBtn) submitBtn.focus();
    }
  };

  const validateAndOpenConfirm = () => {
    if (!symbol.trim()) {
      setValidationError('Falta rellenar el símbolo (Ticker) de la acción.');
      return;
    }
    if (!company.trim()) {
      setValidationError('Falta rellenar el nombre de la empresa.');
      return;
    }
    if (numShares <= 0) {
      setValidationError('Introduce una cantidad de acciones mayor que 0.');
      return;
    }
    if (numPrice <= 0) {
      setValidationError('Introduce un precio por acción mayor que 0.');
      return;
    }
    if (isOverSelling) {
      setValidationError(`No puedes vender más de los ${maxSellableShares} títulos disponibles en cartera.`);
      return;
    }
    const cleanDate = date.trim();
    if (!/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(cleanDate)) {
      setValidationError('Introduce una fecha válida en formato DD/MM/AAAA.');
      return;
    }

    setValidationError(null);
    setShowConfirm(true);
  };

  const handleConfirmSave = () => {
    onSubmit({
      id: operationToEdit?.id,
      type,
      symbol: symbol.trim().toUpperCase(),
      company: company.trim() || symbol.trim().toUpperCase(),
      shares: numShares,
      price: numPrice,
      totalEUR,
      commissionEUR: numCommission,
      date: date.trim(),
      broker,
      overrideBuyTotalEUR,
      overrideBuyPrice,
    });
    // Limpiar formulario tras guardar para que la próxima vez salga sin datos anteriores
    handleClearForm();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showConfirm) {
      handleConfirmSave();
      return;
    }
    validateAndOpenConfirm();
  };

  const handleModalClose = () => {
    handleClearForm();
    onClose();
  };

  const commissionIsBlankOrZero = commissionEUR.trim() === '' || numCommission === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-950/70 shrink-0">
          <div className="flex items-center gap-2">
            {isEditing ? (
              <Pencil className="w-5 h-5 text-cyan-400" />
            ) : type === 'Compra' ? (
              <PlusCircle className="w-5 h-5 text-emerald-400" />
            ) : (
              <ArrowUpRight className="w-5 h-5 text-amber-400" />
            )}
            <h3 className="text-lg font-bold text-white">
              {showConfirm
                ? type === 'Venta'
                  ? 'Confirmar Venta'
                  : 'Confirmar Compra'
                : editingClosedPosition
                ? 'Editar Venta de Posición Cerrada'
                : isEditing
                ? 'Editar Operación de Bolsa'
                : type === 'Compra'
                ? 'Nueva Compra de Acciones'
                : 'Venta de Acciones en Cartera'}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {!showConfirm && (
              <button
                type="button"
                onClick={handleClearForm}
                className="text-[11px] text-slate-300 hover:text-white px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                title="Borrar todos los campos y empezar con el formulario en blanco"
              >
                <RotateCcw className="w-3 h-3 text-cyan-400" />
                <span>Limpiar datos</span>
              </button>
            )}
            <button onClick={handleModalClose} className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {showConfirm ? (
          <div className="p-6 space-y-4 overflow-y-auto animate-in fade-in duration-150">
            <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-100 leading-relaxed">
                <strong className="block text-amber-300 mb-0.5">
                  Revisa los datos antes de guardar
                </strong>
                Comprueba que todas las casillas (cantidad, precio, comisión, broker y fecha) están correctas antes de confirmar.
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl divide-y divide-slate-800/80 text-xs">
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-slate-400">Operación</span>
                <span
                  className={`font-bold px-2 py-0.5 rounded-md ${
                    type === 'Compra'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {type.toUpperCase()}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 gap-3">
                <span className="text-slate-400">Valor</span>
                <span className="text-white font-semibold text-right">
                  {company.trim()} <span className="font-mono text-cyan-400">({symbol.trim().toUpperCase()})</span>
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-slate-400">Cantidad de acciones</span>
                <span className="text-white font-mono font-bold">{formatNumber(numShares, 0, 4)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-slate-400">
                  {type === 'Compra' ? 'Precio de compra' : 'Precio de venta'}
                </span>
                <span className="text-white font-mono font-bold">{formatNumber(numPrice, 2, 4)} €</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 gap-3">
                <span className="text-slate-400">Comisión del broker</span>
                <span
                  className={`font-mono font-bold text-right ${
                    commissionIsBlankOrZero ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {formatEUR(numCommission)}
                  {commissionIsBlankOrZero && (
                    <span className="block text-[10px] font-sans font-normal text-amber-300/90">
                      Sin comisión indicada
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 gap-3">
                <span className="text-slate-400">Broker</span>
                <span className="text-white font-medium text-right">{broker}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-slate-400">Fecha de ejecución</span>
                <span className="text-white font-mono font-semibold">{date.trim()}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/60">
                <span className="text-slate-300 font-medium">
                  {type === 'Compra' ? 'Importe bruto compra' : 'Importe bruto venta'}
                </span>
                <span className={`font-mono font-bold text-sm ${type === 'Compra' ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {formatEUR(totalEUR)}
                </span>
              </div>
              {type === 'Compra' ? (
                <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/60">
                  <span className="text-slate-300 font-medium">Total compra con comisión</span>
                  <span className="font-mono font-bold text-sm text-emerald-300">
                    {formatEUR(roundEUR(totalEUR + numCommission))}
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/60">
                    <span className="text-slate-300 font-medium">Neto venta tras comisión</span>
                    <span className="font-mono font-bold text-sm text-white">{formatEUR(netProceeds)}</span>
                  </div>
                  {effectiveCostBasis > 0 && (
                    <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/60">
                      <span className="text-slate-300 font-medium">Coste compra (c/comisión)</span>
                      <span className="font-mono font-semibold text-slate-200">{formatEUR(effectiveCostBasis)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between px-4 py-3 bg-slate-900/90">
                    <span className="text-slate-200 font-semibold">Resultado fiscal estimado</span>
                    <span
                      className={`font-mono font-bold text-sm ${
                        estimatedGainEUR >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {estimatedGainEUR >= 0 ? `+${formatEUR(estimatedGainEUR)}` : formatEUR(estimatedGainEUR)}
                      {effectiveCostBasis > 0 && (
                        <> ({estimatedGainPercent >= 0 ? `+${estimatedGainPercent.toFixed(2)}` : estimatedGainPercent.toFixed(2)}%)</>
                      )}
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver y revisar</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmSave}
                className={`px-5 py-2.5 text-white rounded-xl text-xs font-bold transition-colors shadow-lg flex items-center gap-1.5 cursor-pointer ${
                  type === 'Compra' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-amber-600 hover:bg-amber-500'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Confirmar y guardar</span>
              </button>
            </div>
          </div>
        ) : (
        <form ref={formRef} onSubmit={handleSubmit} onKeyDown={handleFormKeyDown} noValidate className="p-6 space-y-4 overflow-y-auto">
          {/* Operation Type Switch */}
          {!editingClosedPosition && (
            <div className="grid grid-cols-2 gap-3 p-1 bg-slate-950 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setType('Compra')}
                className={`py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  type === 'Compra'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ArrowDownLeft className="w-4 h-4" /> COMPRA
              </button>
              <button
                type="button"
                onClick={() => setType('Venta')}
                className={`py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  type === 'Venta'
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ArrowUpRight className="w-4 h-4" /> VENTA
              </button>
            </div>
          )}

          {/* Mensaje de validación inline */}
          {validationError && (
            <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs flex items-center gap-2 font-semibold animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Selector rápido para Venta si hay acciones en cartera */}
          {type === 'Venta' && availablePositions.length > 0 && !isEditing && (
            <div className="p-3 bg-amber-950/25 border border-amber-500/30 rounded-xl space-y-1.5">
              <label className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5" />
                Seleccionar acción que tienes en cartera para vender:
              </label>
              <select
                value={symbol}
                onChange={e => handleSelectPortfolioStock(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                <option value="">-- Elige una acción de tu cartera --</option>
                {availablePositions.map(pos => (
                  <option key={pos.id} value={pos.symbol}>
                    {pos.company} ({pos.symbol}) — {pos.shares} títulos disponibles (Coste medio c/com: {formatNumber(getPositionPmcWithCommValue(pos))} €)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Tarjeta de Asistente de Venta (Total o Parcial) */}
          {type === 'Venta' && currentHolding && (!editingClosedPosition || isLinkedSaleOp) && (
            <div className="p-3.5 bg-gradient-to-r from-amber-950/40 via-slate-900 to-amber-950/40 border border-amber-500/40 rounded-xl space-y-2.5 animate-in fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
                <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0"></span>
                  <span className="text-slate-300 font-semibold truncate">{currentHolding.company} ({currentHolding.symbol}):</span>
                  <span className="text-amber-300 font-bold font-mono whitespace-nowrap">{maxSellableShares} títulos disponibles</span>
                </div>
                <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                  PMC con comisiones: <strong className="text-white font-mono whitespace-nowrap">{formatNumber(effectivePmc)} €</strong>
                </span>
              </div>

              {/* Botones de Venta Rápida: Total o Parcial */}
              <div>
                <span className="text-[11px] font-semibold text-slate-300 block mb-1.5">
                  ¿Cuántos títulos vas a vender? (Venta Total o Parcial)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShares(String(maxSellableShares))}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      numShares === maxSellableShares
                        ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400/50'
                        : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    Venta Total (100% · {maxSellableShares} acc.)
                  </button>
                  {maxSellableShares >= 2 && (
                    <button
                      type="button"
                      onClick={() => setShares(String(Math.round(maxSellableShares * 0.75)))}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        numShares === Math.round(maxSellableShares * 0.75)
                          ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400/50'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                      }`}
                    >
                      Venta 75% ({Math.round(maxSellableShares * 0.75)} acc.)
                    </button>
                  )}
                  {maxSellableShares >= 2 && (
                    <button
                      type="button"
                      onClick={() => setShares(String(Math.floor(maxSellableShares / 2)))}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        numShares === Math.floor(maxSellableShares / 2)
                          ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400/50'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                      }`}
                    >
                      Venta 50% ({Math.floor(maxSellableShares / 2)} acc.)
                    </button>
                  )}
                  {maxSellableShares >= 4 && (
                    <button
                      type="button"
                      onClick={() => setShares(String(Math.floor(maxSellableShares / 4)))}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        numShares === Math.floor(maxSellableShares / 4)
                          ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400/50'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                      }`}
                    >
                      Venta 25% ({Math.floor(maxSellableShares / 4)} acc.)
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5 leading-tight">
                  💡 Pulsa un botón de porcentaje o escribe en la casilla de abajo el <strong>número exacto de títulos</strong> que deseas vender.
                </p>
              </div>

              {/* Aviso si excede los títulos en cartera */}
              {isOverSelling && (
                <div className="p-2 rounded-lg bg-red-950/80 border border-red-500/50 text-red-300 text-xs flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>No puedes vender más de los {maxSellableShares} títulos que tienes disponibles.</span>
                </div>
              )}

              {/* Plusvalía / Minusvalía estimada en tiempo real */}
              {numShares > 0 && numPrice > 0 && !isOverSelling && (
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Resultado fiscal estimado:</span>
                  <span className={`font-mono font-bold text-sm whitespace-nowrap ${estimatedGainEUR >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {estimatedGainEUR >= 0 ? `+${formatEUR(estimatedGainEUR)}` : formatEUR(estimatedGainEUR)}
                    {' '}({estimatedGainPercent >= 0 ? `+${estimatedGainPercent.toFixed(2)}` : estimatedGainPercent.toFixed(2)}%)
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Resumen para edición de posición cerrada sin acciones abiertas en cartera */}
          {type === 'Venta' && editingClosedPosition && (!currentHolding || !isLinkedSaleOp) && (
            <div className="p-3.5 bg-gradient-to-r from-cyan-950/40 via-slate-900 to-cyan-950/40 border border-cyan-500/40 rounded-xl space-y-2 animate-in fade-in text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-cyan-300 font-semibold">
                  Posición cerrada: {company || editingClosedPosition.company} ({symbol || editingClosedPosition.symbol})
                </span>
                <span className="text-[11px] text-slate-400 whitespace-nowrap">
                  Coste compra: <strong className="text-white font-mono whitespace-nowrap">{formatEUR(effectiveCostBasis)}</strong>
                </span>
              </div>
              {numShares > 0 && numPrice > 0 && (
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Resultado fiscal estimado:</span>
                  <span className={`font-mono font-bold text-sm whitespace-nowrap ${estimatedGainEUR >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {estimatedGainEUR >= 0 ? `+${formatEUR(estimatedGainEUR)}` : formatEUR(estimatedGainEUR)}
                    {effectiveCostBasis > 0 && (
                      <> ({estimatedGainPercent >= 0 ? `+${estimatedGainPercent.toFixed(2)}` : estimatedGainPercent.toFixed(2)}%)</>
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Symbol & Company */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Símbolo (Ticker)
              </label>
              <input
                type="text"
                value={symbol}
                onChange={e => handleSymbolChange(e.target.value.toUpperCase())}
                placeholder="Ej. NTGY, MSFT, SAN"
                required
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Nombre de la Empresa
              </label>
              <input
                type="text"
                value={company}
                onChange={e => setCompany(e.target.value)}
                placeholder="Ej. Naturgy, Microsoft"
                required
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Shares & Price (Permite cualquier número de decimales sin bloqueo) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-300">
                  Cantidad de Acciones
                </label>
                {currentHolding && type === 'Venta' && (!editingClosedPosition || isLinkedSaleOp) && (
                  <span className="text-[11px] text-amber-400/90 font-mono">
                    Máx: {maxSellableShares}
                  </span>
                )}
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={shares}
                onChange={handleDecimalChange(setShares)}
                placeholder={currentHolding && type === 'Venta' && (!editingClosedPosition || isLinkedSaleOp) ? `Máx. ${maxSellableShares}` : 'Ej. 50'}
                required
                className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-sm text-white focus:outline-none font-mono ${
                  isOverSelling ? 'border-red-500 focus:border-red-400' : 'border-slate-700 focus:border-blue-500'
                }`}
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">
                Número entero o con decimales
              </span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {type === 'Compra' ? 'Precio de Compra por Acción (€)' : 'Precio de Venta por Acción (€)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={price}
                onChange={handleDecimalChange(setPrice)}
                placeholder="0.00"
                required
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
              />
              <span className="text-[10px] text-slate-500 block mt-0.5">
                Permite 2, 3 o 4 decimales (ej. 25,60 €)
              </span>
            </div>
          </div>

          {/* Commission & Broker (Permite mínimo 2 decimales y cualquier número libre) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Comisión del Broker (€)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={commissionEUR}
                onChange={handleDecimalChange(setCommissionEUR)}
                placeholder="0.00"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
              />
              <span className="text-[10px] text-cyan-400 block mt-0.5">
                Mínimo 2 decimales (usa coma o punto, ej. 8,50 o 8.50 €)
              </span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Broker utilizado
              </label>
              <select
                value={broker}
                onChange={e => setBroker(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-medium"
              >
                {[...brokers].sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0)).map(b => (
                  <option key={b.id} value={b.name}>
                    {b.name} ({b.type}){b.active ? ' — [ACTIVO]' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date (y Precio compra ref. al editar una posición cerrada) */}
          <div className={editingClosedPosition && type === 'Venta' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : ''}>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Fecha de Ejecución (DD/MM/AAAA)
              </label>
              <input
                type="text"
                value={date}
                onChange={e => {
                  setDate(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="DD/MM/AAAA"
                required
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>
            {editingClosedPosition && type === 'Venta' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Precio compra ref. c/com (€)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={buyPriceOverride}
                  onChange={handleDecimalChange(setBuyPriceOverride)}
                  placeholder="Opcional"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500 font-mono"
                />
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  Coste de compra de referencia para el cálculo
                </span>
              </div>
            )}
          </div>

          {/* Total Preview */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-1 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-400 font-medium">
                {type === 'Compra' ? 'Importe Total de Compra Estimado:' : 'Importe Bruto de Venta Estimado:'}
              </span>
              <span className={`font-bold text-base font-mono ${type === 'Compra' ? 'text-emerald-400' : 'text-amber-400'}`}>
                {formatEUR(totalEUR)}
              </span>
            </div>
            {type === 'Venta' && numCommission > 0 && numShares > 0 && numPrice > 0 && (
              <div className="flex justify-between items-center text-[11px] text-slate-400 pt-1 border-t border-slate-800/70">
                <span>Neto tras comisión ({formatEUR(numCommission)}):</span>
                <span className="font-mono font-semibold text-slate-200">{formatEUR(netProceeds)}</span>
              </div>
            )}
          </div>

          {/* Acción directa: Registrar dividendo de esta empresa */}
          {isEditing && type === 'Compra' && onRegisterDividend && (() => {
            const symbolPurchases = allOperations.filter(
              o => o.symbol.toUpperCase() === symbol.toUpperCase() && o.type === 'Compra'
            );
            const matchingPos = availablePositions.find(
              p => p.symbol.toUpperCase() === symbol.toUpperCase()
            );
            const totalPortfolioShares = matchingPos ? matchingPos.shares : numShares;
            const hasMultiple = symbolPurchases.length > 1;

            return (
              <div className="p-4 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-emerald-950/80 border border-emerald-500/50 rounded-xl shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5 shadow-sm">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <span className="text-emerald-300">Cobro de dividendos de esta empresa</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-200 border border-emerald-700 font-mono font-bold">
                        {symbol} · {company}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                      {hasMultiple ? (
                        <>
                          Tienes <strong className="text-white font-mono">{symbolPurchases.length} compras</strong> de {company} que suman <strong className="text-emerald-300 font-mono">{totalPortfolioShares} títulos</strong> en cartera (esta compra concreta tiene {numShares} títulos).
                          <span className="block text-cyan-300 font-semibold mt-0.5">
                            ✓ Al pulsar podrás elegir calcular el dividendo sobre los {totalPortfolioShares} títulos totales de la cartera o solo sobre esta compra.
                          </span>
                        </>
                      ) : (
                        <>
                          Abre el registro con la empresa <strong>{company}</strong> fijada con candado y sus {numShares} títulos listos para calcular el importe neto.
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (operationToEdit) {
                      onRegisterDividend({
                        ...operationToEdit,
                        symbol,
                        company,
                        shares: numShares,
                      });
                    }
                  }}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shrink-0 flex items-center justify-center gap-1.5 shadow-md shadow-emerald-950/50 transition-all hover:scale-[1.02] cursor-pointer"
                >
                  <Coins className="w-4 h-4" />
                  <span>Registrar dividendo</span>
                </button>
              </div>
            );
          })()}

          {/* Hint de teclado */}
          <p className="text-[10px] text-slate-500 text-center">
            Pulsa <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono">Intro</kbd> para pasar a la siguiente casilla. Se pedirá confirmación antes de guardar.
          </p>

          {/* Buttons */}
          <div className="pt-1 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={handleModalClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={Boolean(isOverSelling)}
              className={`px-5 py-2 text-white rounded-xl text-xs font-bold transition-colors shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                type === 'Compra' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-amber-600 hover:bg-amber-500'
              }`}
            >
              {isEditing ? (
                <>
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Guardar Cambios</span>
                </>
              ) : type === 'Compra' ? (
                <>
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Registrar Compra</span>
                </>
              ) : (
                <>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Registrar Venta</span>
                </>
              )}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}

