import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

// Runs the real migrations against a throwaway Postgres database and checks the
// access rules from each role's point of view. Needs TEST_DATABASE_URL pointing
// at a server where the user can create databases (CI provides one).
const adminUrl = process.env.TEST_DATABASE_URL;
const dbName = `rls_test_${process.pid}`;

const ids = {
  schoolA: "a0000000-0000-0000-0000-000000000001",
  schoolB: "b0000000-0000-0000-0000-000000000001",
  ownerA: "a0000000-0000-0000-0000-0000000000a1",
  adminA: "a0000000-0000-0000-0000-0000000000a2",
  teacher1: "a0000000-0000-0000-0000-0000000000b1",
  teacher2: "a0000000-0000-0000-0000-0000000000b2",
  parent1: "a0000000-0000-0000-0000-0000000000c1",
  parent2: "a0000000-0000-0000-0000-0000000000c2",
  ownerB: "b0000000-0000-0000-0000-0000000000a1",
  class1: "a0000000-0000-0000-0000-0000000000d1",
  class2: "a0000000-0000-0000-0000-0000000000d2",
  classB: "b0000000-0000-0000-0000-0000000000d1",
  child1: "a0000000-0000-0000-0000-0000000000e1",
  child2: "a0000000-0000-0000-0000-0000000000e2",
  childB: "b0000000-0000-0000-0000-0000000000e1",
};

let root: Client;
let db: Client;

async function seed(c: Client) {
  const users = [
    [ids.ownerA, ids.schoolA, "owner", "Owner A"],
    [ids.adminA, ids.schoolA, "admin", "Admin A"],
    [ids.teacher1, ids.schoolA, "teacher", "Teacher One"],
    [ids.teacher2, ids.schoolA, "teacher", "Teacher Two"],
    [ids.parent1, ids.schoolA, "parent", "Parent One"],
    [ids.parent2, ids.schoolA, "parent", "Parent Two"],
    [ids.ownerB, ids.schoolB, "owner", "Owner B"],
  ];
  await c.query(`insert into public.schools (id, name) values ($1, 'School A'), ($2, 'School B')`, [
    ids.schoolA,
    ids.schoolB,
  ]);
  for (const [id, school, role, name] of users) {
    await c.query(`insert into auth.users (id) values ($1)`, [id]);
    await c.query(
      `insert into public.profiles (id, school_id, role, full_name) values ($1, $2, $3, $4)`,
      [id, school, role, name],
    );
  }
  await c.query(
    `insert into public.classes (id, school_id, name) values ($1, $4, 'Bees'), ($2, $4, 'Butterflies'), ($3, $5, 'Other')`,
    [ids.class1, ids.class2, ids.classB, ids.schoolA, ids.schoolB],
  );
  await c.query(
    `insert into public.staff_assignments (teacher_id, class_id, school_id) values ($1, $2, $5), ($3, $4, $5)`,
    [ids.teacher1, ids.class1, ids.teacher2, ids.class2, ids.schoolA],
  );
  await c.query(
    `insert into public.children (id, school_id, class_id, first_name, last_name, date_of_birth) values
      ($1, $4, $5, 'Ama', 'Mensah', '2022-01-01'),
      ($2, $4, $6, 'Kofi', 'Owusu', '2021-06-01'),
      ($3, $7, $8, 'Esi', 'Boateng', '2022-03-01')`,
    [ids.child1, ids.child2, ids.childB, ids.schoolA, ids.class1, ids.class2, ids.schoolB, ids.classB],
  );
  await c.query(
    `insert into public.guardians (parent_id, child_id, school_id, relationship) values
      ($1, $2, $5, 'mother'), ($3, $4, $5, 'father')`,
    [ids.parent1, ids.child1, ids.parent2, ids.child2, ids.schoolA],
  );
}

/**
 * Runs fn as a logged-in user (or anonymous) inside a transaction that is rolled back.
 * Sessions count as two-step verified (aal2) unless told otherwise.
 */
async function as<T>(userId: string | null, fn: (c: Client) => Promise<T>, aal = "aal2"): Promise<T> {
  await db.query("begin");
  try {
    await db.query(`set local role ${userId ? "authenticated" : "anon"}`);
    const claims = userId ? JSON.stringify({ sub: userId, aal }) : "";
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [claims]);
    return await fn(db);
  } finally {
    await db.query("rollback");
  }
}

async function childIds(userId: string) {
  return as(userId, async (c) => {
    const { rows } = await c.query(`select id from public.children order by id`);
    return rows.map((r) => r.id);
  });
}

describe.skipIf(!adminUrl)("database access rules", () => {
  beforeAll(async () => {
    root = new Client({ connectionString: adminUrl });
    await root.connect();
    await root.query(`drop database if exists ${dbName}`);
    await root.query(`create database ${dbName}`);
    const url = new URL(adminUrl!);
    url.pathname = `/${dbName}`;
    db = new Client({ connectionString: url.toString() });
    await db.connect();
    await db.query(readFileSync(path.join(__dirname, "supabase-stub.sql"), "utf8"));
    const dir = path.join(__dirname, "../../supabase/migrations");
    for (const file of readdirSync(dir).sort()) {
      await db.query(readFileSync(path.join(dir, file), "utf8"));
    }
    await seed(db);
  });

  afterAll(async () => {
    await db?.end();
    await root?.query(`drop database if exists ${dbName}`);
    await root?.end();
  });

  it("gives anonymous visitors no access", async () => {
    await expect(as(null, (c) => c.query(`select * from public.children`))).rejects.toThrow(/permission denied/);
  });

  it("shows a parent only their own child", async () => {
    expect(await childIds(ids.parent1)).toEqual([ids.child1]);
    expect(await childIds(ids.parent2)).toEqual([ids.child2]);
  });

  it("shows a teacher only children in their class", async () => {
    expect(await childIds(ids.teacher1)).toEqual([ids.child1]);
    expect(await childIds(ids.teacher2)).toEqual([ids.child2]);
  });

  it("shows owner and admin every child in their school and none from another school", async () => {
    expect(await childIds(ids.ownerA)).toEqual([ids.child1, ids.child2]);
    expect(await childIds(ids.adminA)).toEqual([ids.child1, ids.child2]);
    expect(await childIds(ids.ownerB)).toEqual([ids.childB]);
  });

  it("gives owner/admin rights only after two-step verification", async () => {
    const seen = await as(ids.adminA, async (c) => (await c.query(`select id from public.children`)).rowCount, "aal1");
    expect(seen).toBe(0);
  });

  it("keeps parents' names and phone numbers away from teachers", async () => {
    const count = await as(ids.teacher1, async (c) => {
      const { rowCount } = await c.query(`select full_name, phone from public.profiles where role = 'parent'`);
      return rowCount;
    });
    expect(count).toBe(0);
  });

  it("stops parents and teachers changing child records", async () => {
    for (const user of [ids.parent1, ids.teacher1]) {
      const updated = await as(user, async (c) => {
        const res = await c.query(`update public.children set allergies = 'x' where id = $1`, [ids.child1]);
        return res.rowCount;
      });
      expect(updated).toBe(0);
      await expect(
        as(user, (c) =>
          c.query(
            `insert into public.children (school_id, first_name, last_name, date_of_birth) values ($1, 'X', 'Y', '2022-01-01')`,
            [ids.schoolA],
          ),
        ),
      ).rejects.toThrow(/row-level security/);
    }
  });

  it("lets an admin enrol a child but not into another school", async () => {
    await as(ids.adminA, (c) =>
      c.query(
        `insert into public.children (school_id, class_id, first_name, last_name, date_of_birth) values ($1, $2, 'Yaw', 'Asante', '2022-02-02')`,
        [ids.schoolA, ids.class1],
      ),
    );
    await expect(
      as(ids.adminA, (c) =>
        c.query(
          `insert into public.children (school_id, first_name, last_name, date_of_birth) values ($1, 'Yaw', 'Asante', '2022-02-02')`,
          [ids.schoolB],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("blocks a deactivated account from everything", async () => {
    await db.query(`update public.profiles set active = false where id = $1`, [ids.parent1]);
    try {
      expect(await childIds(ids.parent1)).toEqual([]);
    } finally {
      await db.query(`update public.profiles set active = true where id = $1`, [ids.parent1]);
    }
  });

  it("only lets the owner change roles", async () => {
    await expect(
      as(ids.adminA, (c) => c.query(`update public.profiles set role = 'admin' where id = $1`, [ids.teacher1])),
    ).rejects.toThrow(/only the owner/);
    await as(ids.ownerA, (c) => c.query(`update public.profiles set role = 'admin' where id = $1`, [ids.teacher1]));
  });

  it("stops anyone changing their own role or deactivating themselves", async () => {
    await expect(
      as(ids.ownerA, (c) => c.query(`update public.profiles set role = 'admin' where id = $1`, [ids.ownerA])),
    ).rejects.toThrow(/your own role/);
    const updated = await as(ids.teacher1, async (c) => {
      const res = await c.query(`update public.profiles set role = 'owner' where id = $1`, [ids.teacher1]);
      return res.rowCount;
    });
    expect(updated).toBe(0);
  });

  it("lets an admin deactivate a teacher", async () => {
    const updated = await as(ids.adminA, async (c) => {
      const res = await c.query(`update public.profiles set active = false where id = $1`, [ids.teacher2]);
      return res.rowCount;
    });
    expect(updated).toBe(1);
  });

  it("hides invites from teachers and parents", async () => {
    await db.query(
      `insert into public.invites (school_id, role, full_name, phone, token_hash, created_by) values ($1, 'teacher', 'New Teacher', '+233240000000', 'hash', $2)`,
      [ids.schoolA, ids.ownerA],
    );
    for (const user of [ids.teacher1, ids.parent1]) {
      const count = await as(user, async (c) => (await c.query(`select * from public.invites`)).rowCount);
      expect(count).toBe(0);
    }
    const count = await as(ids.adminA, async (c) => (await c.query(`select * from public.invites`)).rowCount);
    expect(count).toBe(1);
  });

  it("only lets the owner invite another admin", async () => {
    const invite = (c: Client, by: string) =>
      c.query(
        `insert into public.invites (school_id, role, full_name, email, token_hash, created_by) values ($1, 'admin', 'Office', 'office@example.com', $2, $3)`,
        [ids.schoolA, `hash-${by}`, by],
      );
    await expect(as(ids.adminA, (c) => invite(c, ids.adminA))).rejects.toThrow(/row-level security/);
    await as(ids.ownerA, (c) => invite(c, ids.ownerA));
  });

  it("records changes in an audit log only the owner can read and nobody can alter", async () => {
    const rows = await as(ids.adminA, async (c) => {
      await c.query(`update public.children set allergies = 'peanuts' where id = $1`, [ids.child1]);
      await c.query("reset role");
      const res = await c.query(
        `select actor_id, action from public.audit_log where table_name = 'children' and record_id = $1`,
        [ids.child1],
      );
      return res.rows;
    });
    expect(rows).toContainEqual({ actor_id: ids.adminA, action: "update" });

    const ownerSees = await as(ids.ownerA, async (c) => (await c.query(`select * from public.audit_log`)).rowCount);
    expect(ownerSees).toBeGreaterThan(0);
    const adminSees = await as(ids.adminA, async (c) => (await c.query(`select * from public.audit_log`)).rowCount);
    expect(adminSees).toBe(0);
    await expect(as(ids.ownerA, (c) => c.query(`delete from public.audit_log`))).rejects.toThrow(/permission denied/);
  });

  it("rejects invites that point at another school's class or child, or claim another sender", async () => {
    const insert = (c: Client, role: string, column: string, value: string, by: string) =>
      c.query(
        `insert into public.invites (school_id, role, full_name, phone, ${column}, token_hash, created_by) values ($1, $2, 'X', '+233240000009', $3, $4, $5)`,
        [ids.schoolA, role, value, `hash-${column}-${by}`, by],
      );
    await expect(as(ids.adminA, (c) => insert(c, "parent", "child_id", ids.childB, ids.adminA))).rejects.toThrow(
      /another school/,
    );
    await expect(as(ids.adminA, (c) => insert(c, "teacher", "class_id", ids.classB, ids.adminA))).rejects.toThrow(
      /another school/,
    );
    await expect(as(ids.adminA, (c) => insert(c, "teacher", "class_id", ids.class1, ids.ownerA))).rejects.toThrow(
      /row-level security/,
    );
  });

  it("allows only one account per phone number in a school", async () => {
    await expect(
      as(ids.ownerA, (c) => c.query(`update public.profiles set phone = '+233240000001' where id in ($1, $2)`, [ids.parent1, ids.parent2])),
    ).rejects.toThrow(/duplicate key/);
  });

  it("rejects links between schools", async () => {
    await expect(
      db.query(`insert into public.staff_assignments (teacher_id, class_id, school_id) values ($1, $2, $3)`, [
        ids.teacher1,
        ids.classB,
        ids.schoolA,
      ]),
    ).rejects.toThrow(/crosses schools/);
  });
  describe("daily life", () => {
    const log1 = "a0000000-0000-0000-0000-0000000000f1";

    it("lets a teacher check in only children in their class, as themselves", async () => {
      await as(ids.teacher1, (c) =>
        c.query(`insert into public.attendance (school_id, child_id, checked_in_by) values ($1, $2, $3)`, [
          ids.schoolA,
          ids.child1,
          ids.teacher1,
        ]),
      );
      await expect(
        as(ids.teacher1, (c) =>
          c.query(`insert into public.attendance (school_id, child_id, checked_in_by) values ($1, $2, $3)`, [
            ids.schoolA,
            ids.child2,
            ids.teacher1,
          ]),
        ),
      ).rejects.toThrow(/row-level security/);
      await expect(
        as(ids.teacher1, (c) =>
          c.query(`insert into public.attendance (school_id, child_id, checked_in_by) values ($1, $2, $3)`, [
            ids.schoolA,
            ids.child1,
            ids.teacher2,
          ]),
        ),
      ).rejects.toThrow(/row-level security/);
    });

    it("lets a teacher record check-out but not rewrite the check-in", async () => {
      await db.query(`insert into public.attendance (school_id, child_id, checked_in_by) values ($1, $2, $3)`, [
        ids.schoolA,
        ids.child1,
        ids.teacher1,
      ]);
      try {
        const updated = await as(ids.teacher1, async (c) =>
          (
            await c.query(
              `update public.attendance set checked_out_at = now(), checked_out_by = $2, collected_by = 'Parent One' where child_id = $1`,
              [ids.child1, ids.teacher1],
            )
          ).rowCount,
        );
        expect(updated).toBe(1);
        await expect(
          as(ids.teacher1, (c) =>
            c.query(`update public.attendance set checked_in_at = now() - interval '1 hour' where child_id = $1`, [
              ids.child1,
            ]),
          ),
        ).rejects.toThrow(/school office/);
        await expect(
          as(ids.teacher1, (c) =>
            c.query(`update public.attendance set checked_out_at = now(), checked_out_by = $2 where child_id = $1`, [
              ids.child1,
              ids.teacher2,
            ]),
          ),
        ).rejects.toThrow(/person doing it/);
        expect(await as(ids.parent1, async (c) => (await c.query(`select * from public.attendance`)).rowCount)).toBe(1);
        expect(await as(ids.parent2, async (c) => (await c.query(`select * from public.attendance`)).rowCount)).toBe(0);
      } finally {
        await db.query(`delete from public.attendance`);
      }
    });

    it("gives teachers pick-up names for their own class only, without phone numbers", async () => {
      const mine = await as(ids.teacher1, async (c) => (await c.query(`select * from public.pickup_options($1)`, [ids.child1])).rows);
      expect(mine).toEqual([{ name: "Parent One", relationship: "mother", is_parent: true }]);
      const other = await as(ids.teacher1, async (c) => (await c.query(`select * from public.pickup_options($1)`, [ids.child2])).rowCount);
      expect(other).toBe(0);
      await expect(as(null, (c) => c.query(`select * from public.pickup_options($1)`, [ids.child1]))).rejects.toThrow(
        /permission denied/,
      );
    });

    it("shows a parent a group log but only their own child's tag on it", async () => {
      await as(ids.adminA, async (c) => {
        await c.query(
          `insert into public.activity_logs (id, school_id, kind, body, logged_by) values ($1, $2, 'activity', 'Pouring water', $3)`,
          [log1, ids.schoolA, ids.adminA],
        );
        await c.query(`insert into public.activity_children (log_id, child_id, school_id) values ($1, $2, $4), ($1, $3, $4)`, [
          log1,
          ids.child1,
          ids.child2,
          ids.schoolA,
        ]);
        await c.query("reset role");
        await c.query(`set local role authenticated`);
        await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: ids.parent1, aal: "aal1" })]);
        const logs = await c.query(`select body from public.activity_logs`);
        const tags = await c.query(`select child_id from public.activity_children`);
        expect(logs.rows).toEqual([{ body: "Pouring water" }]);
        expect(tags.rows).toEqual([{ child_id: ids.child1 }]);
        await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: ids.ownerB, aal: "aal2" })]);
        expect((await c.query(`select * from public.activity_logs`)).rowCount).toBe(0);
      });
    });

    it("lets a teacher log and tag only their own class, and read back what they wrote", async () => {
      await as(ids.teacher1, async (c) => {
        const { rows } = await c.query(
          `insert into public.activity_logs (school_id, kind, body, logged_by) values ($1, 'meal', 'Ate all', $2) returning id`,
          [ids.schoolA, ids.teacher1],
        );
        await c.query(`insert into public.activity_children (log_id, child_id, school_id) values ($1, $2, $3)`, [
          rows[0].id,
          ids.child1,
          ids.schoolA,
        ]);
        await expect(
          c.query(`insert into public.activity_children (log_id, child_id, school_id) values ($1, $2, $3)`, [
            rows[0].id,
            ids.child2,
            ids.schoolA,
          ]),
        ).rejects.toThrow(/row-level security/);
      });
      await expect(
        as(ids.parent1, (c) =>
          c.query(`insert into public.activity_logs (school_id, kind, body, logged_by) values ($1, 'note', 'x', $2)`, [
            ids.schoolA,
            ids.parent1,
          ]),
        ),
      ).rejects.toThrow(/row-level security/);
    });

    it("lets only owner/admin manage tasks, and staff tick only tasks open to them", async () => {
      // Templates are created as the admin and kept for the rest of this test.
      const create = async (c: Client) => {
        const a = await c.query(
          `insert into public.task_templates (school_id, name, frequency) values ($1, 'Check fire extinguisher', 'daily') returning id`,
          [ids.schoolA],
        );
        const b = await c.query(
          `insert into public.task_templates (school_id, name, frequency, weekday, assignee_id) values ($1, 'Clean water tank', 'weekly', 5, $2) returning id`,
          [ids.schoolA, ids.teacher2],
        );
        return [a.rows[0].id, b.rows[0].id];
      };
      await as(ids.adminA, create);
      const [anyone, forTeacher2] = await create(db);
      try {
        await expect(
          as(ids.teacher1, (c) =>
            c.query(`insert into public.task_templates (school_id, name, frequency) values ($1, 'x', 'daily')`, [ids.schoolA]),
          ),
        ).rejects.toThrow(/row-level security/);
        const tick = (c: Client, template: string, by: string, date = "now()") =>
          c.query(
            `insert into public.task_completions (school_id, template_id, due_date, done_by) values ($1, $2, ((${date}) at time zone 'Africa/Accra')::date, $3)`,
            [ids.schoolA, template, by],
          );
        await as(ids.teacher1, (c) => tick(c, anyone, ids.teacher1));
        await expect(as(ids.teacher1, (c) => tick(c, forTeacher2, ids.teacher1))).rejects.toThrow(/row-level security/);
        await as(ids.teacher2, (c) => tick(c, forTeacher2, ids.teacher2));
        await expect(
          as(ids.teacher1, (c) => tick(c, anyone, ids.teacher1, "now() + interval '3 days'")),
        ).rejects.toThrow(/row-level security/);
        expect(await as(ids.parent1, async (c) => (await c.query(`select * from public.task_templates`)).rowCount)).toBe(0);
        expect(await as(ids.ownerB, async (c) => (await c.query(`select * from public.task_templates`)).rowCount)).toBe(0);
        await expect(
          db.query(`update public.task_templates set assignee_id = $2 where id = $1`, [anyone, ids.parent1]),
        ).rejects.toThrow(/staff of this school/);
      } finally {
        await db.query(`delete from public.task_templates`);
      }
    });
  });
  describe("daily life, part 2", () => {
    it("never lets staff write their own clock-ins, and shows each teacher only their own", async () => {
      await expect(
        as(ids.teacher1, (c) =>
          c.query(`insert into public.staff_shifts (school_id, staff_id) values ($1, $2)`, [ids.schoolA, ids.teacher1]),
        ),
      ).rejects.toThrow(/row-level security/);
      await db.query(`insert into public.staff_shifts (school_id, staff_id) values ($1, $2), ($1, $3)`, [
        ids.schoolA,
        ids.teacher1,
        ids.teacher2,
      ]);
      try {
        const count = (u: string) => as(u, async (c) => (await c.query(`select * from public.staff_shifts`)).rowCount);
        expect(await count(ids.teacher1)).toBe(1);
        expect(await count(ids.adminA)).toBe(2);
        expect(await count(ids.parent1)).toBe(0);
        expect(await count(ids.ownerB)).toBe(0);
        const changed = await as(ids.teacher1, async (c) =>
          (await c.query(`update public.staff_shifts set clock_in_at = now() - interval '2 hours'`)).rowCount,
        );
        expect(changed).toBe(0);
        await expect(
          db.query(`insert into public.staff_shifts (school_id, staff_id, date) values ($1, $2, '2026-01-05')`, [
            ids.schoolA,
            ids.parent1,
          ]),
        ).rejects.toThrow(/only staff/);
      } finally {
        await db.query(`delete from public.staff_shifts`);
      }
    });

    it("keeps pick-up PIN hashes away from every logged-in user", async () => {
      await db.query(`insert into public.pickup_pins (parent_id, school_id, pin_hash) values ($1, $2, 'x')`, [
        ids.parent1,
        ids.schoolA,
      ]);
      try {
        for (const u of [ids.parent1, ids.teacher1, ids.ownerA]) {
          await expect(as(u, (c) => c.query(`select * from public.pickup_pins`))).rejects.toThrow(/permission denied/);
        }
        const has = (u: string) => as(u, async (c) => (await c.query(`select public.has_pickup_pin() as v`)).rows[0].v);
        expect(await has(ids.parent1)).toBe(true);
        expect(await has(ids.parent2)).toBe(false);
      } finally {
        await db.query(`delete from public.pickup_pins`);
      }
    });

    it("lets a parent switch only their own daily SMS", async () => {
      await as(ids.parent1, async (c) => {
        await c.query(`select public.set_daily_sms(false)`);
        await c.query("reset role");
        const { rows } = await c.query(`select id, daily_sms from public.profiles where id in ($1, $2) order by id`, [
          ids.parent1,
          ids.parent2,
        ]);
        expect(rows).toEqual([
          { id: ids.parent1, daily_sms: false },
          { id: ids.parent2, daily_sms: true },
        ]);
      });
    });

    it("hides a group photo from parents unless every child in it has photo consent", async () => {
      const log = "a0000000-0000-0000-0000-0000000000f9";
      await db.query(`insert into public.activity_logs (id, school_id, kind, body, logged_by) values ($1, $2, 'note', 'x', $3)`, [
        log,
        ids.schoolA,
        ids.adminA,
      ]);
      await db.query(`insert into public.activity_children (log_id, child_id, school_id) values ($1, $2, $4), ($1, $3, $4)`, [
        log,
        ids.child1,
        ids.child2,
        ids.schoolA,
      ]);
      await db.query(`insert into public.media (school_id, log_id, path, thumb_path) values ($1, $2, 'p', 't')`, [
        ids.schoolA,
        log,
      ]);
      try {
        const count = (u: string) => as(u, async (c) => (await c.query(`select * from public.media`)).rowCount);
        await db.query(`update public.children set photo_consent = true where id = $1`, [ids.child1]);
        expect(await count(ids.parent1)).toBe(0);
        expect(await count(ids.teacher1)).toBe(1);
        await db.query(`update public.children set photo_consent = true where id = $1`, [ids.child2]);
        expect(await count(ids.parent1)).toBe(1);
        expect(await count(ids.ownerB)).toBe(0);
        await expect(
          as(ids.teacher1, (c) =>
            c.query(`insert into public.media (school_id, log_id, path, thumb_path) values ($1, $2, 'p2', 't2')`, [
              ids.schoolA,
              log,
            ]),
          ),
        ).rejects.toThrow(/row-level security/);
      } finally {
        await db.query(`update public.children set photo_consent = false`);
        await db.query(`delete from public.activity_logs where id = $1`, [log]);
      }
    });
  });
  describe("money", () => {
    const plan = "a0000000-0000-0000-0000-000000000101";
    const feed = "a0000000-0000-0000-0000-000000000102";
    const inv = "a0000000-0000-0000-0000-000000000103";

    beforeAll(async () => {
      await db.query(
        `insert into public.fee_plans (id, school_id, name, kind, amount_pesewas) values ($1, $3, 'Full day', 'termly', 150000), ($2, $3, 'Lunch', 'feeding', 1500)`,
        [plan, feed, ids.schoolA],
      );
      await db.query(
        `insert into public.invoices (id, school_id, child_id, kind, description, due_on) values ($1, $2, $3, 'one_off', 'Uniform', '2026-12-01')`,
        [inv, ids.schoolA, ids.child1],
      );
      await db.query(
        `insert into public.invoice_lines (school_id, invoice_id, description, unit_pesewas, quantity) values ($1, $2, 'Uniform', 25000, 2)`,
        [ids.schoolA, inv],
      );
    });

    it("lets only the owner set fees", async () => {
      const add = (u: string) =>
        as(u, (c) =>
          c.query(`insert into public.fee_plans (school_id, name, kind, amount_pesewas) values ($1, 'Books', 'one_off', 5000)`, [
            ids.schoolA,
          ]),
        );
      await add(ids.ownerA);
      await expect(add(ids.adminA)).rejects.toThrow(/row-level security/);
      await expect(add(ids.teacher1)).rejects.toThrow(/row-level security/);
    });

    it("shows invoices and balances to the office and the child's own parents, never to teachers", async () => {
      const invoices = (u: string) => as(u, async (c) => (await c.query(`select id from public.invoices`)).rowCount);
      expect(await invoices(ids.parent1)).toBe(1);
      expect(await invoices(ids.parent2)).toBe(0);
      expect(await invoices(ids.teacher1)).toBe(0);
      expect(await invoices(ids.adminA)).toBe(1);
      expect(await invoices(ids.ownerB)).toBe(0);
      const balance = await as(ids.parent1, async (c) =>
        (await c.query(`select child_id, balance_pesewas::int as b from public.child_balances`)).rows,
      );
      expect(balance).toEqual([{ child_id: ids.child1, b: 50000 }]);
      expect(await as(ids.teacher1, async (c) => (await c.query(`select * from public.child_balances where balance_pesewas <> 0`)).rowCount)).toBe(0);
    });

    it("charges feeding automatically for each day a child on a feeding plan is checked in", async () => {
      await db.query(`update public.children set feeding_plan_id = $1 where id = $2`, [feed, ids.child1]);
      try {
        await as(ids.teacher1, async (c) => {
          await c.query(`insert into public.attendance (school_id, child_id, checked_in_by) values ($1, $2, $3)`, [
            ids.schoolA,
            ids.child1,
            ids.teacher1,
          ]);
          await c.query("reset role");
          const { rows } = await c.query(`select amount_pesewas from public.feeding_charges where child_id = $1`, [ids.child1]);
          expect(rows).toEqual([{ amount_pesewas: 1500 }]);
        });
        await expect(db.query(`update public.children set feeding_plan_id = $1 where id = $2`, [plan, ids.child1])).rejects.toThrow(
          /feeding plan/,
        );
      } finally {
        await db.query(`update public.children set feeding_plan_id = null`);
      }
    });

    it("lets the office record cash but never a Paystack payment, and only the owner voids", async () => {
      const pay = (u: string, method: string) =>
        as(u, (c) =>
          c.query(
            `insert into public.payments (school_id, child_id, amount_pesewas, method, status, paid_at, recorded_by) values ($1, $2, 1000, $3, 'success', now(), $4) returning id`,
            [ids.schoolA, ids.child1, method, u],
          ),
        );
      await pay(ids.adminA, "cash");
      await expect(pay(ids.adminA, "paystack")).rejects.toThrow(/row-level security|violates check/);
      await expect(pay(ids.parent1, "cash")).rejects.toThrow(/row-level security/);
      await expect(pay(ids.teacher1, "cash")).rejects.toThrow(/row-level security/);

      const { rows } = await db.query(
        `insert into public.payments (school_id, child_id, amount_pesewas, method, status, paid_at, recorded_by) values ($1, $2, 1000, 'cash', 'success', now(), $3) returning id`,
        [ids.schoolA, ids.child1, ids.adminA],
      );
      const pid = rows[0].id;
      try {
        const voidAs = (u: string) =>
          as(u, async (c) => (await c.query(`update public.payments set status = 'void', void_reason = 'typo' where id = $1`, [pid])).rowCount);
        expect(await voidAs(ids.adminA)).toBe(0);
        await expect(
          as(ids.ownerA, (c) => c.query(`update public.payments set amount_pesewas = 5 where id = $1`, [pid])),
        ).rejects.toThrow(/only be voided/);
        expect(await voidAs(ids.ownerA)).toBe(1);
      } finally {
        await db.query(`delete from public.payments`);
      }
    });

    it("lets an invoice only be voided with a reason, never edited", async () => {
      await expect(
        as(ids.ownerA, (c) => c.query(`update public.invoices set due_on = '2030-01-01' where id = $1`, [inv])),
      ).rejects.toThrow(/only be voided/);
      const n = await as(ids.ownerA, async (c) =>
        (await c.query(`update public.invoices set voided_at = now(), void_reason = 'duplicate' where id = $1`, [inv])).rowCount,
      );
      expect(n).toBe(1);
      expect(
        await as(ids.adminA, async (c) =>
          (await c.query(`update public.invoices set voided_at = now(), void_reason = 'x' where id = $1`, [inv])).rowCount,
        ),
      ).toBe(0);
    });
  });
  describe("oversight and communication", () => {
    it("never lets a teacher send or read a message, and keeps each parent to their own conversation", async () => {
      const send = (u: string, parent: string) =>
        as(u, (c) =>
          c.query(`insert into public.messages (school_id, parent_id, sender_id, body) values ($1, $2, $3, 'Hello')`, [
            ids.schoolA,
            parent,
            u,
          ]),
        );
      await send(ids.parent1, ids.parent1);
      await send(ids.adminA, ids.parent1);
      await expect(send(ids.teacher1, ids.parent1)).rejects.toThrow(/row-level security/);
      await expect(send(ids.teacher1, ids.teacher1)).rejects.toThrow(/row-level security/);
      await expect(send(ids.parent1, ids.parent2)).rejects.toThrow(/row-level security/);
      await expect(send(ids.adminA, ids.teacher1)).rejects.toThrow(/row-level security/);
      await expect(
        as(ids.teacher1, (c) =>
          c.query(`insert into public.announcements (school_id, title, body, created_by) values ($1, 'x', 'y', $2)`, [
            ids.schoolA,
            ids.teacher1,
          ]),
        ),
      ).rejects.toThrow(/row-level security/);

      await db.query(`insert into public.messages (school_id, parent_id, sender_id, body) values ($1, $2, $2, 'Hi')`, [
        ids.schoolA,
        ids.parent1,
      ]);
      try {
        const count = (u: string) => as(u, async (c) => (await c.query(`select * from public.messages`)).rowCount);
        expect(await count(ids.parent1)).toBe(1);
        expect(await count(ids.parent2)).toBe(0);
        expect(await count(ids.teacher1)).toBe(0);
        expect(await count(ids.adminA)).toBe(1);
        expect(await count(ids.ownerB)).toBe(0);
      } finally {
        await db.query(`delete from public.messages`);
      }
    });

    it("shows class announcements only to that class's families", async () => {
      await db.query(
        `insert into public.announcements (school_id, class_id, title, body, created_by) values ($1, $2, 'Bees trip', 'x', $4), ($1, null, 'All', 'y', $4), ($1, $3, 'Butterflies', 'z', $4)`,
        [ids.schoolA, ids.class1, ids.class2, ids.ownerA],
      );
      try {
        const titles = (u: string) =>
          as(u, async (c) => (await c.query(`select title from public.announcements order by title`)).rows.map((r) => r.title));
        expect(await titles(ids.parent1)).toEqual(["All", "Bees trip"]);
        expect(await titles(ids.parent2)).toEqual(["All", "Butterflies"]);
        expect(await titles(ids.teacher1)).toEqual(["All", "Bees trip", "Butterflies"]);
        expect(await titles(ids.ownerB)).toEqual([]);
      } finally {
        await db.query(`delete from public.announcements`);
      }
    });

    it("lets incidents be reported by the child's teacher, acknowledged by a parent and signed off by the office, never edited", async () => {
      const report = (u: string, child: string) =>
        as(u, async (c) =>
          (
            await c.query(
              `insert into public.incidents (school_id, child_id, kind, occurred_at, description, reported_by) values ($1, $2, 'accident', now(), 'Fell over', $3) returning id`,
              [ids.schoolA, child, u],
            )
          ).rows[0].id,
        );
      await expect(report(ids.teacher1, ids.child2)).rejects.toThrow(/row-level security/);
      await expect(report(ids.parent1, ids.child1)).rejects.toThrow(/row-level security/);
      const { rows } = await db.query(
        `insert into public.incidents (school_id, child_id, kind, occurred_at, description, reported_by) values ($1, $2, 'accident', now(), 'Fell over', $3) returning id`,
        [ids.schoolA, ids.child1, ids.teacher1],
      );
      const id = rows[0].id;
      try {
        // as() rolls back, so each check reads its own change back as the database owner.
        const ackBy = (u: string) =>
          as(u, async (c) => {
            await c.query(`select public.acknowledge_incident($1)`, [id]);
            await c.query("reset role");
            return (await c.query(`select parent_ack_by from public.incidents where id = $1`, [id])).rows[0].parent_ack_by;
          });
        expect(await ackBy(ids.parent2)).toBeNull();
        expect(await ackBy(ids.parent1)).toBe(ids.parent1);
        await expect(
          as(ids.adminA, (c) => c.query(`update public.incidents set description = 'Nothing happened' where id = $1`, [id])),
        ).rejects.toThrow(/not changed/);
        const n = await as(ids.adminA, async (c) =>
          (await c.query(`update public.incidents set owner_signoff_at = now(), owner_note = 'ok' where id = $1`, [id])).rowCount,
        );
        expect(n).toBe(1);
        expect(await as(ids.teacher1, async (c) => (await c.query(`update public.incidents set owner_note = 'x'`)).rowCount)).toBe(0);
      } finally {
        await db.query(`delete from public.incidents`);
      }
    });

    it("lets a parent fill in only their own child's enrolment pack and only request pick-up people", async () => {
      const saved = await as(ids.parent1, async (c) => {
        await c.query(`select public.submit_enrolment($1, 'Peanuts', '', 'Dr Asante', '0302000000', true, false, true, 'v1')`, [ids.child1]);
        await c.query("reset role");
        return (await c.query(`select allergies, photo_consent from public.children where id = $1`, [ids.child1])).rows[0];
      });
      expect(saved).toEqual({ allergies: "Peanuts", photo_consent: true });
      await expect(
        as(ids.parent1, (c) => c.query(`select public.submit_enrolment($1, 'x', '', '', '', true, true, true, 'v1')`, [ids.child2])),
      ).rejects.toThrow(/not your child/);
      try {
        await expect(
          as(ids.parent1, (c) =>
            c.query(
              `insert into public.authorised_pickups (school_id, child_id, full_name, approved, requested_by) values ($1, $2, 'Uncle Kwame', true, $3)`,
              [ids.schoolA, ids.child1, ids.parent1],
            ),
          ),
        ).rejects.toThrow(/row-level security/);
        await as(ids.parent1, (c) =>
          c.query(
            `insert into public.authorised_pickups (school_id, child_id, full_name, approved, requested_by) values ($1, $2, 'Uncle Kwame', false, $3)`,
            [ids.schoolA, ids.child1, ids.parent1],
          ),
        );
        await db.query(
          `insert into public.authorised_pickups (school_id, child_id, full_name, approved, requested_by) values ($1, $2, 'Uncle Kwame', false, $3)`,
          [ids.schoolA, ids.child1, ids.parent1],
        );
        const names = await as(ids.teacher1, async (c) =>
          (await c.query(`select name from public.pickup_options($1)`, [ids.child1])).rows.map((r) => r.name),
        );
        expect(names).toEqual(["Parent One"]);
        await db.query(`insert into public.emergency_contacts (school_id, child_id, full_name, phone) values ($1, $2, 'Auntie', '0240000000')`, [
          ids.schoolA,
          ids.child1,
        ]);
        expect(await as(ids.teacher1, async (c) => (await c.query(`select * from public.emergency_contacts`)).rowCount)).toBe(0);
        expect(await as(ids.parent1, async (c) => (await c.query(`select * from public.emergency_contacts`)).rowCount)).toBe(1);
      } finally {
        await db.query(
          `update public.children set allergies = null, photo_consent = false, doctor_name = null, doctor_phone = null, health_consent = false, enrolment_submitted_at = null`,
        );
        await db.query(`delete from public.consent_records`);
        await db.query(`delete from public.authorised_pickups`);
        await db.query(`delete from public.emergency_contacts`);
      }
    });

    it("keeps enquiries to the office", async () => {
      await db.query(
        `insert into public.enquiries (school_id, parent_name, phone, child_first_name, child_last_name, child_dob) values ($1, 'Abena', '+233241234567', 'Yaw', 'Asare', '2023-01-01')`,
        [ids.schoolA],
      );
      try {
        const count = (u: string) => as(u, async (c) => (await c.query(`select * from public.enquiries`)).rowCount);
        expect(await count(ids.adminA)).toBe(1);
        expect(await count(ids.teacher1)).toBe(0);
        expect(await count(ids.parent1)).toBe(0);
        await expect(as(null, (c) => c.query(`select * from public.enquiries`))).rejects.toThrow(/permission denied/);
      } finally {
        await db.query(`delete from public.enquiries`);
      }
    });

    it("lets teachers draft reports, only the office share them, and parents read only shared ones", async () => {
      const term = (
        await db.query(
          `insert into public.terms (school_id, name, starts_on, ends_on, fees_due_on) values ($1, 'Term 1', '2026-09-01', '2026-12-15', '2026-09-15') returning id`,
          [ids.schoolA],
        )
      ).rows[0].id;
      try {
        const id = await as(ids.teacher1, async (c) =>
          (
            await c.query(
              `insert into public.reports (school_id, child_id, term_id, body, author_id) values ($1, $2, $3, 'A lovely term', $4) returning id`,
              [ids.schoolA, ids.child1, term, ids.teacher1],
            )
          ).rows[0].id,
        );
        void id;
        const { rows } = await db.query(
          `insert into public.reports (school_id, child_id, term_id, body, author_id) values ($1, $2, $3, 'A lovely term', $4) returning id`,
          [ids.schoolA, ids.child1, term, ids.teacher1],
        );
        const rid = rows[0].id;
        const parentSees = () => as(ids.parent1, async (c) => (await c.query(`select * from public.reports`)).rowCount);
        expect(await parentSees()).toBe(0);
        await expect(as(ids.teacher1, (c) => c.query(`update public.reports set shared_at = now() where id = $1`, [rid]))).rejects.toThrow(
          /only the office/,
        );
        expect(
          await as(ids.adminA, async (c) => (await c.query(`update public.reports set shared_at = now() where id = $1`, [rid])).rowCount),
        ).toBe(1);
        await db.query(`update public.reports set shared_at = now() where id = $1`, [rid]);
        expect(await parentSees()).toBe(1);
        await expect(as(ids.teacher1, (c) => c.query(`update public.reports set body = 'changed' where id = $1`, [rid]))).rejects.toThrow(
          /has been shared/,
        );
        expect(await as(ids.teacher2, async (c) => (await c.query(`select * from public.reports`)).rowCount)).toBe(0);
      } finally {
        await db.query(`delete from public.terms`);
      }
    });
  });
  describe("email", () => {
    it("lets a parent set or clear only their own receipt email", async () => {
      await as(ids.parent1, async (c) => {
        await c.query(`select public.set_receipt_email(' Ama.Parent@Example.com ')`);
        await c.query(`select public.set_receipt_email(null)`);
        await c.query("reset role");
        const { rows } = await c.query(
          `select id, receipt_email from public.profiles where id in ($1, $2) order by id`,
          [ids.parent1, ids.parent2],
        );
        expect(rows).toEqual([
          { id: ids.parent1, receipt_email: null },
          { id: ids.parent2, receipt_email: null },
        ]);
      });
      await as(ids.parent1, async (c) => {
        await c.query(`select public.set_receipt_email('ama.parent@example.com')`);
        await c.query("reset role");
        const { rows } = await c.query(`select receipt_email from public.profiles where id = $1`, [ids.parent1]);
        expect(rows[0].receipt_email).toBe("ama.parent@example.com");
      });
    });

    it("rejects a bad receipt email and ignores non-parents", async () => {
      await expect(as(ids.parent1, (c) => c.query(`select public.set_receipt_email('not an email')`))).rejects.toThrow(
        /invalid email/,
      );
      await as(ids.teacher1, async (c) => {
        await c.query(`select public.set_receipt_email('t@example.com')`);
        await c.query("reset role");
        const { rows } = await c.query(`select receipt_email from public.profiles where id = $1`, [ids.teacher1]);
        expect(rows[0].receipt_email).toBeNull();
      });
      await expect(as(null, (c) => c.query(`select public.set_receipt_email('a@example.com')`))).rejects.toThrow(
        /permission denied/,
      );
    });
  });
  describe("data protection", () => {
    afterEach(async () => {
      await db.query(`delete from public.consent_records`);
      await db.query(`delete from public.media`);
      await db.query(`delete from public.activity_children`);
      await db.query(`delete from public.activity_logs`);
      await db.query(`delete from public.emergency_contacts`);
      await db.query(`delete from public.enquiries`);
      await db.query(
        `update public.children set status = 'active', left_date = null, allergies = null, medical_notes = null, doctor_name = null,
           photo_consent = false, outings_consent = false, health_consent = false, enrolment_submitted_at = null, details_cleared_at = null`,
      );
    });

    it("needs health consent for the enrolment form and records each consent change", async () => {
      await expect(
        as(ids.parent1, (c) => c.query(`select public.submit_enrolment($1, 'Peanuts', '', '', '', true, false, false, 'v1')`, [ids.child1])),
      ).rejects.toThrow(/health consent required/);
      await expect(
        as(ids.parent1, (c) => c.query(`select public.submit_enrolment($1, 'Peanuts', '', '', '', true, false, true, '')`, [ids.child1])),
      ).rejects.toThrow(/privacy notice version required/);

      const submit = (photos: boolean, version: string) =>
        db.query("begin").then(async () => {
          await db.query("set local role authenticated");
          await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: ids.parent1, aal: "aal1" })]);
          await db.query(`select public.submit_enrolment($1, 'Peanuts', '', '', '', $2, false, true, $3)`, [ids.child1, photos, version]);
          await db.query("commit");
        });
      await submit(true, "v1");
      await submit(true, "v1"); // nothing changed: nothing new recorded
      await submit(false, "v2"); // photo consent withdrawn, new notice
      const { rows } = await db.query(
        `select kind, granted, notice_version, given_by from public.consent_records where child_id = $1 order by id`,
        [ids.child1],
      );
      expect(rows.map((r) => `${r.kind}:${r.granted}:${r.notice_version}`)).toEqual([
        "privacy_notice:true:v1",
        "health_data:true:v1",
        "photos:true:v1",
        "outings:false:v1",
        "privacy_notice:true:v2",
        "photos:false:v2",
      ]);
      expect(rows.every((r) => r.given_by === ids.parent1)).toBe(true);

      expect(await as(ids.parent1, async (c) => (await c.query(`select * from public.consent_records`)).rowCount)).toBe(6);
      expect(await as(ids.parent2, async (c) => (await c.query(`select * from public.consent_records`)).rowCount)).toBe(0);
      expect(await as(ids.teacher1, async (c) => (await c.query(`select * from public.consent_records`)).rowCount)).toBe(0);
      expect(await as(ids.adminA, async (c) => (await c.query(`select * from public.consent_records`)).rowCount)).toBe(6);
      await expect(
        as(ids.adminA, (c) => c.query(`update public.consent_records set granted = true`)),
      ).rejects.toThrow(/permission denied/);
      await expect(
        as(ids.parent1, (c) =>
          c.query(
            `insert into public.consent_records (school_id, child_id, kind, granted, notice_version) values ($1, $2, 'photos', true, 'v1')`,
            [ids.schoolA, ids.child1],
          ),
        ),
      ).rejects.toThrow(/permission denied/);
    });

    it("lets only the owner clear a departed child's details, photos and audit copies", async () => {
      const log = "a0000000-0000-0000-0000-0000000000f8";
      await db.query(
        `update public.children set allergies = 'Peanuts', medical_notes = 'Asthma', doctor_name = 'Dr A' where id in ($1, $2)`,
        [ids.child1, ids.child2],
      );
      await db.query(`insert into public.emergency_contacts (school_id, child_id, full_name, phone) values ($1, $2, 'Auntie', '0240000000')`, [
        ids.schoolA,
        ids.child1,
      ]);
      await db.query(`insert into public.activity_logs (id, school_id, kind, body, logged_by) values ($1, $2, 'note', 'x', $3)`, [
        log,
        ids.schoolA,
        ids.adminA,
      ]);
      await db.query(`insert into public.activity_children (log_id, child_id, school_id) values ($1, $2, $3)`, [log, ids.child1, ids.schoolA]);
      await db.query(`insert into public.media (school_id, log_id, path, thumb_path) values ($1, $2, 'solo.jpg', 'solo-t.jpg')`, [
        ids.schoolA,
        log,
      ]);
      const clear = (u: string, child = ids.child1) =>
        as(u, async (c) => (await c.query(`select public.clear_left_child_details($1) as paths`, [child])).rows[0].paths);

      await expect(clear(ids.ownerA)).rejects.toThrow(/has not left/);
      await db.query(`update public.children set status = 'left', left_date = '2025-07-31' where id = $1`, [ids.child1]);
      await expect(clear(ids.adminA)).rejects.toThrow(/not allowed/);
      await expect(clear(ids.parent1)).rejects.toThrow(/not allowed/);
      await expect(clear(ids.ownerB)).rejects.toThrow(/not allowed/);

      await db.query("begin");
      await db.query("set local role authenticated");
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: ids.ownerA, aal: "aal2" })]);
      const { rows } = await db.query(`select public.clear_left_child_details($1) as paths`, [ids.child1]);
      await db.query("commit");
      expect([...rows[0].paths].sort()).toEqual(["solo-t.jpg", "solo.jpg"]);

      const kid = (await db.query(`select first_name, allergies, medical_notes, doctor_name, details_cleared_at from public.children where id = $1`, [ids.child1])).rows[0];
      expect(kid).toMatchObject({ first_name: "Ama", allergies: null, medical_notes: null, doctor_name: null });
      expect(kid.details_cleared_at).not.toBeNull();
      expect((await db.query(`select * from public.emergency_contacts where child_id = $1`, [ids.child1])).rowCount).toBe(0);
      expect((await db.query(`select * from public.media`)).rowCount).toBe(0);
      const leaks = await db.query(
        `select * from public.audit_log where (table_name = 'children' and record_id = $1 and (old_data::text like '%Asthma%' or new_data::text like '%Asthma%'))
           or (table_name = 'emergency_contacts' and (old_data::text like '%Auntie%' or new_data::text like '%Auntie%'))`,
        [ids.child1],
      );
      expect(leaks.rowCount).toBe(0);
      // The other child's details are untouched.
      expect((await db.query(`select allergies from public.children where id = $1`, [ids.child2])).rows[0].allergies).toBe("Peanuts");
    });

    it("keeps a group photo while another child in it is still at the school", async () => {
      const log = "a0000000-0000-0000-0000-0000000000f7";
      await db.query(`insert into public.activity_logs (id, school_id, kind, body, logged_by) values ($1, $2, 'note', 'x', $3)`, [
        log,
        ids.schoolA,
        ids.adminA,
      ]);
      await db.query(`insert into public.activity_children (log_id, child_id, school_id) values ($1, $2, $4), ($1, $3, $4)`, [
        log,
        ids.child1,
        ids.child2,
        ids.schoolA,
      ]);
      await db.query(`insert into public.media (school_id, log_id, path, thumb_path) values ($1, $2, 'group.jpg', 'group-t.jpg')`, [
        ids.schoolA,
        log,
      ]);
      await db.query(`update public.children set status = 'left', left_date = '2025-07-31' where id = $1`, [ids.child1]);
      const paths = await as(ids.ownerA, async (c) => (await c.query(`select public.clear_left_child_details($1) as p`, [ids.child1])).rows[0].p);
      expect(paths).toEqual([]);
      expect((await db.query(`select * from public.media`)).rowCount).toBe(1);
    });

    it("deletes old enquiries and their audit copies, and only the server can run it", async () => {
      await db.query(
        `insert into public.enquiries (school_id, parent_name, phone, child_first_name, child_last_name, child_dob) values
          ($1, 'Old Enquirer', '0240000001', 'A', 'B', '2022-01-01'),
          ($1, 'New Enquirer', '0240000002', 'C', 'D', '2022-01-01')`,
        [ids.schoolA],
      );
      // The table's trigger stamps updated_at, so backdate with it switched off.
      await db.query(`alter table public.enquiries disable trigger same_school`);
      await db.query(`update public.enquiries set updated_at = now() - interval '13 months' where parent_name = 'Old Enquirer'`);
      await db.query(`alter table public.enquiries enable trigger same_school`);
      await expect(as(ids.ownerA, (c) => c.query(`select public.run_retention()`))).rejects.toThrow(/permission denied/);
      const { rows } = await db.query(`select public.run_retention() as r`);
      expect(rows[0].r.enquiries).toBe(1);
      const left = await db.query(`select parent_name from public.enquiries`);
      expect(left.rows.map((r) => r.parent_name)).toEqual(["New Enquirer"]);
      const audit = await db.query(
        `select * from public.audit_log where table_name = 'enquiries' and (old_data::text like '%Old Enquirer%' or new_data::text like '%Old Enquirer%')`,
      );
      expect(audit.rowCount).toBe(0);
    });
  });
});
