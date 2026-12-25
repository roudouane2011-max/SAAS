import 'dart:convert';

import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';
import 'package:uuid/uuid.dart';

import 'app_config.dart';

/// A cashier action captured on the phone while offline (or online — the
/// queue is always drained through the same idempotent push).
class QueuedOperation {
  QueuedOperation({
    required this.clientOpId,
    required this.kind,
    required this.payload,
    required this.queuedAt,
  });

  /// Idempotency key: the server applies each (tenantId, clientOpId) once.
  final String clientOpId;
  final String kind;
  final Map<String, dynamic> payload;
  final DateTime queuedAt;

  Map<String, dynamic> toSyncJson() => {
        'clientOpId': clientOpId,
        'kind': kind,
        'source': AppConfig.source,
        'payload': payload,
      };
}

/// Device-local operation log backed by SQLite (`elgolea-local.db`).
///
/// The schema intentionally mirrors the Tauri desktop store (ADR-010) so all
/// three device classes (web IndexedDB, desktop SQLite, mobile SQLite) share
/// one sync contract. PostgreSQL in the cloud remains the source of truth —
/// this table only holds not-yet-acknowledged operations.
class LocalStore {
  LocalStore._();
  static final LocalStore instance = LocalStore._();

  Database? _db;
  final Uuid _uuid = const Uuid();

  Future<Database> get db async {
    _db ??= await openDatabase(
      p.join(await getDatabasesPath(), 'elgolea-local.db'),
      version: 1,
      onCreate: (database, version) async {
        await database.execute('''
          CREATE TABLE sync_ops (
            clientOpId TEXT PRIMARY KEY,
            kind TEXT NOT NULL,
            payload TEXT NOT NULL,
            source TEXT NOT NULL,
            queuedAt TEXT NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0
          )
        ''');
      },
    );
    return _db!;
  }

  Future<QueuedOperation> enqueue(String kind, Map<String, dynamic> payload) async {
    final op = QueuedOperation(
      clientOpId: 'op-${_uuid.v4()}',
      kind: kind,
      payload: payload,
      queuedAt: DateTime.now().toUtc(),
    );
    final database = await db;
    await database.insert(
      'sync_ops',
      {
        'clientOpId': op.clientOpId,
        'kind': op.kind,
        'payload': jsonEncode(op.payload),
        'source': AppConfig.source,
        'queuedAt': op.queuedAt.toIso8601String(),
        'attempts': 0,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
    return op;
  }

  Future<List<QueuedOperation>> pending() async {
    final database = await db;
    final rows = await database.query('sync_ops', orderBy: 'queuedAt ASC');
    return rows
        .map(
          (r) => QueuedOperation(
            clientOpId: r['clientOpId'] as String,
            kind: r['kind'] as String,
            payload: jsonDecode(r['payload'] as String) as Map<String, dynamic>,
            queuedAt: DateTime.parse(r['queuedAt'] as String),
          ),
        )
        .toList();
  }

  Future<void> remove(List<String> clientOpIds) async {
    if (clientOpIds.isEmpty) return;
    final database = await db;
    final placeholders = List.filled(clientOpIds.length, '?').join(',');
    await database.rawDelete(
      'DELETE FROM sync_ops WHERE clientOpId IN ($placeholders)',
      clientOpIds,
    );
  }

  Future<int> pendingCount() async => (await pending()).length;
}
