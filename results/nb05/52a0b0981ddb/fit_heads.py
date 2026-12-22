import hashlib, random, time
import numpy as np
import pandas as pd
import torch
import torch.nn.functional as F
from sklearn.metrics import f1_score
import research_data as rd
import newsclip_head as head
import development as dev

def tensors(data,device):
    return tuple(torch.tensor(x,dtype=torch.float32,device=device) for x in (data.text,data.image,data.labels))

def objective(logits,labels,weight,margin):
    bce = F.binary_cross_entropy_with_logits(logits,labels)
    pairs = logits.view(-1,2)  # the forward pass has already scored each example independently
    rank = F.relu(margin - (pairs[:,1]-pairs[:,0])).mean()
    return bce + weight*rank, bce, rank

def checkpoint(root,name,seed,rule='f1'):
    return root/'checkpoints'/f'{name}_{seed}_{rule}.pt'

def fit(train,monitor,name,seed,cfg,root,device):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    model = head.Head(name).to(device)
    init = hashlib.sha256(b''.join(p.detach().cpu().numpy().tobytes() for p in model.parameters())).hexdigest()
    order = hashlib.sha256()
    opt = torch.optim.AdamW(model.parameters(),lr=cfg['lr'],weight_decay=cfg['weight_decay'])
    weight = cfg['rank_weight'] if name=='compact_rank' else 0.0
    tx,vx,y = tensors(train,device)
    tm,vm,ym = tensors(monitor,device)
    target = monitor.labels
    rd.require(np.array_equal(train.labels[train.pairs],np.tile([0,1],(len(train.pairs),1))), 'Bad rank order')
    best = {'f1':(-np.inf,-np.inf), 'bce':(-np.inf,)}
    epochs = {}
    history = []
    (root/'checkpoints').mkdir(parents=True,exist_ok=True)
    for epoch in range(1,cfg['epochs']+1):
        start = time.perf_counter()
        model.train()
        sums = torch.zeros(4,device=device)
        n = 0
        for idx in rd.paired_batches(train,cfg['groups_per_batch'],seed,epoch-1):
            order.update(idx.tobytes())
            rows = torch.as_tensor(idx.ravel(),dtype=torch.long,device=device)
            opt.zero_grad(set_to_none=True)
            z = model(tx[rows],vx[rows])
            loss,bce,rank = objective(z,y[rows],weight,cfg['margin'])
            loss.backward()
            opt.step()
            with torch.no_grad():
                acc = ((z>=0)==y[rows].bool()).float().mean()
                sums += len(z)*torch.stack((loss,bce,rank,acc))
            n += len(z)
        rd.require(n==len(y),'Incomplete training epoch')
        model.eval()
        with torch.inference_mode():
            z = model(tm,vm)
            val_loss = F.binary_cross_entropy_with_logits(z,ym).item()
            pred = z.cpu().numpy()>=cfg['threshold']
        train_loss,train_bce,train_rank,train_acc = (sums/n).tolist()
        rd.require(np.isfinite([train_loss,train_bce,train_rank,val_loss]).all(),'Non-finite loss')
        f1 = float(f1_score(target,pred,average='macro',zero_division=0))
        history.append(dict(model=name,seed=seed,epoch=epoch,train_loss=train_loss,train_bce=train_bce,
            train_rank=train_rank,train_acc=train_acc,val_bce=val_loss,val_macro_f1=f1,val_acc=(pred==target).mean(),
            weight=weight,init_sha=init,batch_sha=order.hexdigest(),seconds=time.perf_counter()-start))
        for rule,key in [('f1',(f1,-val_loss)),('bce',(-val_loss,))]:
            if key>best[rule]:
                best[rule],epochs[rule] = key,epoch
                torch.save(dict(model=name,seed=seed,epoch=epoch,rule=rule,weight=weight,
                    val_macro_f1=f1,val_bce=val_loss,weights=model.state_dict()),checkpoint(root,name,seed,rule))
    table = pd.DataFrame(history)
    for rule in epochs:
        table['best_'+rule] = table.epoch==epochs[rule]
    print(f'{name:13} seed={seed} | best F1 {best["f1"][0]:.4f} @ {epochs["f1"]}, min BCE {-best["bce"][0]:.4f} @ {epochs["bce"]}')
    return table

def evaluate_grid(train,val,masks,names,cfg,out,device):
    data = dev.training_sample(train,cfg)
    h, tables = [], []
    for seed in cfg['seeds']:
        for name in names:
            h.append(fit(data,val,name,seed,cfg,out,device))
            for rule in ('f1','bce'):
                model,state = head.load_model(checkpoint(out,name,seed,rule),device)
                scores = head.score(model,val.text,val.image)
                table = dev.metrics(val,name,seed,scores,0,masks).assign(rule=rule,epoch=state['epoch'])
                overall = table.loc[table['slice']=='all'].iloc[0]
                np.testing.assert_allclose([overall.macro_f1,overall.bce],[state['val_macro_f1'],state['val_bce']],atol=1e-5)
                tables.append(table)
    history, results = pd.concat(h,ignore_index=True), pd.concat(tables,ignore_index=True)
    history.to_csv(out/'results/training_history.csv',index=False)
    results.to_csv(out/'results/validation_metrics.csv',index=False)
    return history,results

def compare_curves(history,out):
    import matplotlib.pyplot as plt
    names = history.model.unique()
    fig,axes = plt.subplots(2,len(names),figsize=(4*len(names),6),squeeze=False)
    for col,name in enumerate(names):
        g = history[history.model==name].groupby('epoch')
        for row,fields in enumerate([['train_bce','val_bce'],['val_macro_f1']]):
            ax=axes[row,col]
            for field in fields:
                mean = g[field].mean()
                ax.plot(mean.index,mean,marker='.',label=field)
            ax.set(title=name if row==0 else '',xlabel='Epoch')
            ax.legend()
    fig.tight_layout()
    fig.savefig(out/'figures/curves.png',dpi=140)
    plt.show()
    plt.close(fig)
