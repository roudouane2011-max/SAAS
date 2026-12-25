import 'package:flutter/material.dart';

import '../core/app_config.dart';
import '../core/local_store.dart';
import '../core/sync_client.dart';

/// POS quick-sale — unlocked by module `app-pos-saas`
/// (server screen key: `pos_quick_sale`, queueKind: `market_quick_sale`).
///
/// Works fully offline: the sale is written to the local SQLite queue and
/// pushed idempotently to /api/sync/push when connectivity returns.
class PosQuickSaleScreen extends StatefulWidget {
  const PosQuickSaleScreen({super.key, required this.client});

  final SyncClient client;

  @override
  State<PosQuickSaleScreen> createState() => _PosQuickSaleScreenState();
}

class _PosQuickSaleScreenState extends State<PosQuickSaleScreen> {
  final _barcode = TextEditingController();
  final _qty = TextEditingController(text: '1');
  final _clientName = TextEditingController(text: 'زبون مباشر');
  int _pending = 0;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  @override
  void dispose() {
    _barcode.dispose();
    _qty.dispose();
    _clientName.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    final n = await LocalStore.instance.pendingCount();
    if (mounted) setState(() => _pending = n);
  }

  Future<void> _queueSale() async {
    if (_barcode.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('أدخل الباركود أو رمز الصنف')),
      );
      return;
    }
    setState(() => _busy = true);
    try {
      await LocalStore.instance.enqueue(AppConfig.kindMarketQuickSale, {
        'barcodeOrSku': _barcode.text.trim(),
        'qty': double.tryParse(_qty.text) ?? 1,
        'clientName': _clientName.text.trim(),
      });
      try {
        await widget.client.flushQueue();
      } catch (_) {
        // Offline / unauthorized: the op stays safely in the local queue.
      }
    } finally {
      if (mounted) setState(() => _busy = false);
      await _refresh();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('نقطة البيع السريعة')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            controller: _barcode,
            decoration: const InputDecoration(labelText: 'الباركود / SKU', border: OutlineInputBorder()),
            autofocus: true,
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _qty,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: 'الكمية', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _clientName,
            decoration: const InputDecoration(labelText: 'اسم الزبون', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 20),
          FilledButton.icon(
            onPressed: _busy ? null : _queueSale,
            icon: const Icon(Icons.point_of_sale),
            label: Text(_busy ? 'جارٍ الحفظ…' : 'حفظ البيع (يعمل دون اتصال)'),
          ),
          const SizedBox(height: 16),
          Text('عمليات معلقة على الجهاز: $_pending',
              style: Theme.of(context).textTheme.bodyMedium),
        ],
      ),
    );
  }
}
