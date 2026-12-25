-- The packers' work queue at each dark store (stretch step: FOR UPDATE SKIP LOCKED).
create table pick_task (
    id         bigint generated always as identity primary key,
    store_code text        not null,
    order_no   text        not null,
    status     text        not null default 'NEW' check (status in ('NEW', 'PICKING', 'DONE')),
    packer     text,
    claimed_at timestamptz
);
-- Packers only ever ask for the oldest NEW tasks of one store; a partial index serves that query.
create index pick_task_new_idx on pick_task (store_code, id) where status = 'NEW';
