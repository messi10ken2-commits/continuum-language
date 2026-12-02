"""Real PostgreSQL dump/encrypt/download-simulation/restore with synthetic data.

Run inside the backup image: no production connection or bucket credentials.
"""
import json
import os
from pathlib import Path
import shutil
import tempfile
import psycopg2
from backup import run, counts, content_fingerprints, crypt_file, isolated_restore


def main():
    with tempfile.TemporaryDirectory(prefix="continuum-backup-") as temp:
        root = Path(temp)
        shutil.chown(root, user="postgres", group="postgres")
        socket = root / "source-socket"
        socket.mkdir()
        shutil.chown(socket, user="postgres", group="postgres")
        local = {"PATH": os.environ["PATH"], "HOME": "/var/lib/postgresql",
                 "PGHOST": str(socket), "PGPORT": "55431", "PGUSER": "postgres",
                 "PGDATABASE": "postgres", "LC_ALL": "C.UTF-8"}
        cluster = root / "source"
        run(["gosu", "postgres", "initdb", "-D", str(cluster), "--auth-local=trust",
             "--auth-host=reject", "--encoding=UTF8", "--locale=C.UTF-8"], env=local)
        run(["gosu", "postgres", "pg_ctl", "-D", str(cluster), "-l", str(root/"source.log"),
             "-o", f"-k {socket} -p 55431 -c listen_addresses='' -c shared_buffers=32MB", "-w", "start"], env=local)
        try:
            with psycopg2.connect(host=str(socket), port=55431, user="postgres", dbname="postgres") as conn:
                with conn.cursor() as cur:
                    cur.execute("""CREATE TABLE users(id integer PRIMARY KEY,name text);
                        CREATE TABLE practice_attempts(id integer PRIMARY KEY,user_id integer REFERENCES users(id),score integer);
                        CREATE TABLE assessments(id integer PRIMARY KEY,user_id integer REFERENCES users(id),result jsonb);
                        CREATE TABLE class_notes(id integer PRIMARY KEY,user_id integer REFERENCES users(id),note text);
                        CREATE TABLE class_bookings(id integer PRIMARY KEY,user_id integer REFERENCES users(id),starts_at timestamptz);
                        INSERT INTO users VALUES(1,'Synthetic learner'),(2,'Synthetic teacher');
                        INSERT INTO practice_attempts VALUES(1,1,80);
                        INSERT INTO assessments VALUES(1,1,'{"level":"A1"}');
                        INSERT INTO class_notes VALUES(1,1,'架空の学習メモ');
                        INSERT INTO class_bookings VALUES(1,1,'2026-12-03 12:00:00+00');""")
                conn.commit()
                expected, fingerprints = counts(conn), content_fingerprints(conn, counts(conn))
            dump = root / "database.dump"
            run(["pg_dump", "--format=custom", "--no-owner", "--no-privileges", "--file="+str(dump)], env=local)
            encrypted, downloaded, decoded = [root/n for n in ["encrypted", "downloaded", "decoded"]]
            key = os.urandom(32)
            crypt_file(dump, encrypted, key)
            shutil.copyfile(encrypted, downloaded)
            crypt_file(downloaded, decoded, key, decrypt=True)
            isolated_restore(decoded, expected, root, fingerprints=fingerprints)
            # A same-row-count data change must not count as a successful restore.
            bad = [list(row) for row in fingerprints]
            bad[0][2] = "0"*64
            second = root/"negative"
            second.mkdir()
            try:
                isolated_restore(decoded, expected, second, fingerprints=bad)
            except RuntimeError as error:
                assert str(error) == "RESTORE_CONTENT_MISMATCH"
            else:
                raise AssertionError("Modified content passed restoration checks")
            print(json.dumps({"status":"passed", "realPostgres":True,
                "productionAccess":False,"tableCount":len(expected),
                "contentVerifiedTables":[r[1] for r in fingerprints],
                "tamperedContentRejected":True}))
        finally:
            run(["gosu", "postgres", "pg_ctl", "-D", str(cluster), "-m", "immediate", "-w", "stop"], env=local)


if __name__ == "__main__":
    main()
