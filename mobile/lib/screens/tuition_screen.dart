import 'package:flutter/material.dart';

import '../core/app_config.dart';
import '../core/local_store.dart';
import '../core/sync_client.dart';

/// School tuition collection — unlocked by module `app-school-saas`
/// (server screen key: `school_tuition`, queueKind: `school_tuition`).
///
/// Offline-first like the POS screen: receipts are queued in SQLite and
/// pushed idempotently; the cloud issues the official receipt numbers.
class TuitionScreen extends StatefulWidget {
  const TuitionScreen({super.key, required this.client});

  final SyncClient client;

  @override
  State<TuitionScreen> createState() => _TuitionScreenState();
}

class _TuitionScreenState extends State<TuitionScreen> {
  final _student = TextEditingController();
  final _className = TextEditingController(text: 'القسم العام');
  final _amount = TextEditingController();
  final _paid = TextEditingController();
  String _method = 'cash';
  int _pending = 0;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  @override
  void dispose() {
    _student.dispose();
    _className.dispose();
    _amount.dispose();
    _paid.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    final n = await LocalStore.instance.pendingCount();
    if (mounted) setState(() => _pending = n);
  }

  Future<void> _queueReceipt() async {
    final amount = double.tryParse(_amount.text) ?? 0;
    final paid = double.tryParse(_paid.text) ?? 0;
    if (_student.text.trim().isEmpty || amount <= 0 || paid < 0 || paid > amount) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تحقق من اسم التلميذ والمبالغ (المدفوع ≤ الإجمالي)')),
      );
      return;
    }
    setState(() => _busy = true);
    try {
      await LocalStore.instance.enqueue(AppConfig.kindSchoolTuition, {
        'studentName': _student.text.trim(),
        'classNameAr': _className.text.trim(),
        'termAr': 'الفصل الأول 2026',
        'amountDzd': amount,
        'paidDzd': paid,
        'paymentMethod': _method,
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
      appBar: AppBar(title: const Text('تحصيل الرسوم الدراسية')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            controller: _student,
            decoration: const InputDecoration(labelText: 'اسم التلميذ', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _className,
            decoration: const InputDecoration(labelText: 'القسم', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _amount,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: 'المبلغ الإجمالي (دج)', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _paid,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: 'المبلغ المدفوع (دج)', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _method,
            decoration: const InputDecoration(labelText: 'طريقة الدفع', border: OutlineInputBorder()),
            items: const [
              DropdownMenuItem(value: 'cash', child: Text('نقداً')),
              DropdownMenuItem(value: 'ccp', child: Text('CCP')),
              DropdownMenuItem(value: 'edahabia', child: Text('الذهبية')),
              DropdownMenuItem(value: 'cib', child: Text('CIB')),
            ],
            onChanged: (v) => setState(() => _method = v ?? 'cash'),
          ),
          const SizedBox(height: 20),
          FilledButton.icon(
            onPressed: _busy ? null : _queueReceipt,
            icon: const Icon(Icons.receipt_long),
            label: Text(_busy ? 'جارٍ الحفظ…' : 'حفظ الإيصال (يعمل دون اتصال)'),
          ),
          const SizedBox(height: 16),
          Text('عمليات معلقة على الجهاز: $_pending',
              style: Theme.of(context).textTheme.bodyMedium),
        ],
      ),
    );
  }
}
