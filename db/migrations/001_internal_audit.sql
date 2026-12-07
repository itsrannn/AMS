-- Private PostgreSQL baseline. Apply only to an approved, empty backend.
-- app.user_id is set transaction-locally by a trusted API after authenticating its administrator.
BEGIN;
CREATE SCHEMA ia;
CREATE TABLE ia.users (id uuid PRIMARY KEY, subject text UNIQUE NOT NULL, active boolean NOT NULL DEFAULT true);
CREATE TABLE ia.workspaces (id uuid PRIMARY KEY, company text NOT NULL);
CREATE TABLE ia.members (workspace uuid REFERENCES ia.workspaces, actor uuid REFERENCES ia.users, role text NOT NULL CHECK(role IN ('admin','reader')), PRIMARY KEY(workspace,actor));
CREATE FUNCTION ia.can_access(w uuid,edit boolean) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
SELECT EXISTS(SELECT 1 FROM ia.members m JOIN ia.users u ON u.id=m.actor WHERE m.workspace=w AND u.active AND u.id=nullif(current_setting('app.user_id',true),'')::uuid AND (NOT edit OR m.role='admin')) $$;
-- Every composite FK includes workspace, so an accidental cross-company association fails.
CREATE TABLE ia.plants (workspace uuid REFERENCES ia.workspaces,id uuid,name text NOT NULL,details jsonb NOT NULL DEFAULT '{}', PRIMARY KEY(workspace,id));
CREATE TABLE ia.departments (LIKE ia.plants INCLUDING ALL,plant uuid NOT NULL,parent uuid,FOREIGN KEY(workspace,plant) REFERENCES ia.plants, FOREIGN KEY(workspace,parent) REFERENCES ia.departments);
CREATE TABLE ia.personnel (LIKE ia.plants INCLUDING ALL,department uuid,FOREIGN KEY(workspace,department) REFERENCES ia.departments);
CREATE TABLE ia.standards (LIKE ia.plants INCLUDING ALL,version text NOT NULL,scheme text NOT NULL);
CREATE TABLE ia.clauses (LIKE ia.plants INCLUDING ALL,standard uuid NOT NULL,number text NOT NULL,FOREIGN KEY(workspace,standard) REFERENCES ia.standards);
CREATE TABLE ia.documents (LIKE ia.plants INCLUDING ALL,department uuid,number text NOT NULL,revision text NOT NULL,FOREIGN KEY(workspace,department) REFERENCES ia.departments);
CREATE TABLE ia.programs (LIKE ia.plants INCLUDING ALL,plant uuid NOT NULL,lead uuid,starts date,ends date,status text NOT NULL,FOREIGN KEY(workspace,plant) REFERENCES ia.plants,FOREIGN KEY(workspace,lead) REFERENCES ia.personnel,CHECK(ends>=starts));
CREATE TABLE ia.program_standards (workspace uuid,program uuid,standard uuid,PRIMARY KEY(workspace,program,standard),FOREIGN KEY(workspace,program) REFERENCES ia.programs,FOREIGN KEY(workspace,standard) REFERENCES ia.standards);
CREATE TABLE ia.audit_groups (LIKE ia.plants INCLUDING ALL,program uuid NOT NULL,ordinal integer NOT NULL,FOREIGN KEY(workspace,program) REFERENCES ia.programs);
CREATE TABLE ia.schedules (workspace uuid,id uuid,audit_group uuid NOT NULL,audit_date date,starts time,ends time,status text NOT NULL,details jsonb DEFAULT '{}',PRIMARY KEY(workspace,id),FOREIGN KEY(workspace,audit_group) REFERENCES ia.audit_groups,CHECK(ends>starts));
CREATE TABLE ia.group_departments (workspace uuid,audit_group uuid,department uuid,PRIMARY KEY(workspace,audit_group,department),FOREIGN KEY(workspace,audit_group) REFERENCES ia.audit_groups,FOREIGN KEY(workspace,department) REFERENCES ia.departments);
CREATE TABLE ia.assignments (workspace uuid,schedule uuid,person uuid,role text,PRIMARY KEY(workspace,schedule,person,role),FOREIGN KEY(workspace,schedule) REFERENCES ia.schedules,FOREIGN KEY(workspace,person) REFERENCES ia.personnel);
CREATE TABLE ia.findings (workspace uuid,id uuid,audit_group uuid NOT NULL,department uuid NOT NULL,seq integer CHECK(seq>0),class text NOT NULL,description text NOT NULL,clause uuid,status text NOT NULL CHECK(status IN ('Open','In Progress','Waiting Verification','Closed')),details jsonb DEFAULT '{}',PRIMARY KEY(workspace,id),UNIQUE(workspace,audit_group,seq),FOREIGN KEY(workspace,audit_group,department) REFERENCES ia.group_departments,FOREIGN KEY(workspace,clause) REFERENCES ia.clauses);
CREATE TABLE ia.actions (workspace uuid,finding uuid,pic uuid,cause text,correction text,corrective_action text,target date,actual date,approval uuid,details jsonb DEFAULT '{}',PRIMARY KEY(workspace,finding),FOREIGN KEY(workspace,finding) REFERENCES ia.findings,FOREIGN KEY(workspace,pic) REFERENCES ia.personnel,FOREIGN KEY(workspace,approval) REFERENCES ia.personnel);
CREATE TABLE ia.verifications (workspace uuid,id uuid,finding uuid,audit_group uuid,verifier uuid,result text,verified date,closed date,details jsonb DEFAULT '{}',PRIMARY KEY(workspace,id),CHECK(num_nonnulls(finding,audit_group)=1),FOREIGN KEY(workspace,finding) REFERENCES ia.findings,FOREIGN KEY(workspace,audit_group) REFERENCES ia.audit_groups,FOREIGN KEY(workspace,verifier) REFERENCES ia.personnel);
CREATE TABLE ia.evidence (workspace uuid,id uuid,finding uuid NOT NULL,object_key text UNIQUE NOT NULL,category text NOT NULL,details jsonb DEFAULT '{}',PRIMARY KEY(workspace,id),FOREIGN KEY(workspace,finding) REFERENCES ia.findings);
CREATE TABLE ia.attendance (workspace uuid, program uuid,slot text CHECK(slot IN ('Opening','Closing')),object_key text UNIQUE NOT NULL,pages integer CHECK(pages>0),PRIMARY KEY(workspace,program,slot),FOREIGN KEY(workspace,program) REFERENCES ia.programs);
CREATE TABLE ia.templates (LIKE ia.plants INCLUDING ALL,section text NOT NULL,revision text NOT NULL,UNIQUE(workspace,section,revision));
CREATE TABLE ia.signed_sections (workspace uuid,id uuid,program uuid NOT NULL,section text NOT NULL,source_hash text NOT NULL,object_key text UNIQUE NOT NULL,PRIMARY KEY(workspace,id),FOREIGN KEY(workspace,program) REFERENCES ia.programs);
CREATE TABLE ia.reports (workspace uuid,id uuid,program uuid NOT NULL,version integer NOT NULL,generated_by uuid REFERENCES ia.users,snapshot jsonb NOT NULL,object_key text UNIQUE NOT NULL,finalized_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(workspace,id),UNIQUE(workspace,program,version),FOREIGN KEY(workspace,program) REFERENCES ia.programs);
CREATE TABLE ia.audit_log (workspace uuid REFERENCES ia.workspaces,id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor uuid REFERENCES ia.users,at timestamptz NOT NULL DEFAULT now(),operation text NOT NULL,entity text NOT NULL,record_key jsonb NOT NULL);
CREATE FUNCTION ia.log_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r jsonb; BEGIN r=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
INSERT INTO ia.audit_log(workspace,actor,operation,entity,record_key) VALUES((r->>'workspace')::uuid,nullif(current_setting('app.user_id',true),'')::uuid,TG_OP,TG_TABLE_NAME,r - 'details' - 'snapshot');
RETURN NULL; END $$;
DO $$ DECLARE t text; BEGIN
FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='ia' AND tablename NOT IN ('workspaces','users','members') LOOP
 EXECUTE format('ALTER TABLE ia.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY view_rows ON ia.%I FOR SELECT USING(ia.can_access(workspace,false))',t);
 IF t<>'audit_log' THEN
 EXECUTE format('CREATE POLICY add_rows ON ia.%I FOR INSERT WITH CHECK(ia.can_access(workspace,true))',t);
 IF t NOT IN ('reports','signed_sections') THEN
 EXECUTE format('CREATE POLICY edit_rows ON ia.%I FOR UPDATE USING(ia.can_access(workspace,true)) WITH CHECK(ia.can_access(workspace,true))',t);
 EXECUTE format('CREATE POLICY delete_rows ON ia.%I FOR DELETE USING(ia.can_access(workspace,true))',t); END IF;
 EXECUTE format('CREATE TRIGGER audit_change AFTER INSERT OR UPDATE OR DELETE ON ia.%I FOR EACH ROW EXECUTE FUNCTION ia.log_change()',t); END IF;
END LOOP; END $$;
REVOKE ALL ON SCHEMA ia FROM PUBLIC;
COMMIT;
