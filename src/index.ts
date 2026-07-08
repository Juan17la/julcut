import express, { urlencoded } from "express";
import type { Request, Response } from "express";
import { Hash } from "node:crypto";

import { Url } from "node:url";

const app = express();
const PORT = 2007;

app.use(express.json());
app.use(urlencoded({ extended: true }));

type shortenedLink {
    shortened_url : string,
    real_url : string
}



app.post("/shortener", (req: Request, res: Response) => {
    let url_real = req.url_real;
    let name_shortened_url = req.name_shortened_url;



    res.send("SHORTENED!!");
});

app.listen(PORT, () => {
    
    console.log("We're on, Yey!");
});
